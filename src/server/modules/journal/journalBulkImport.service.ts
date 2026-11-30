import { z } from "zod";
import {
  cleanupTempExcelFile,
  type ParsedExcelUpload,
} from "@/server/middlewares/excelMulterUpload";
import {
  acquireBulkImportExecutionLock,
  completeBulkImportSession,
  createBulkImportSession,
  getOwnedBulkImportSession,
  releaseBulkImportExecutionLock,
  type BulkImportSession,
} from "@/server/utils/bulkImport/bulkImportSessionStore";
import {
  cellToTrimmedString,
  formatCellForDisplay,
  parseSpreadsheetWorkbook,
  validateMappedColumns,
  type NormalizedExcelCellValue,
  type ParsedExcelColumn,
} from "@/server/utils/bulkImport/excelWorkbookParser";
import {
  ConflictError,
  ValidationError,
} from "@/server/utils/errors/AppError";
import { isPrismaUniqueConstraintError } from "@/server/utils/errors/prismaErrors";
import { JOURNAL_MAX_YEAR, JOURNAL_MIN_YEAR } from "./journal.constants";
import { journalRepository } from "./journal.repository";
import type { CreateJournalInput } from "./journal.types";
import {
  getImportableJournalAttributeMap,
  getImportableJournalAttributes,
  type ImportableJournalAttribute,
  type JournalAttributeMetadata,
} from "./journalBulkImport.schema";

export interface JournalBulkImportValidationErrorItem {
  rowNumber: number;
  columnName: string;
  journalAttribute: ImportableJournalAttribute | "";
  invalidValue: string;
  reason: string;
}

export type JournalBulkImportRowStatus = "VALID" | "INVALID" | "DUPLICATE";

export interface JournalBulkImportRowPreview {
  rowNumber: number;
  status: JournalBulkImportRowStatus;
  mappedValues: CreateJournalInput;
  errors: JournalBulkImportValidationErrorItem[];
}

export interface JournalBulkImportParseResponseDto {
  uploadSessionId: string;
  fileName: string;
  sheetName: string;
  headerRowNumber: number;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  columns: ParsedExcelColumn[];
  journalAttributes: JournalAttributeMetadata[];
  suggestedMappings: Record<string, ImportableJournalAttribute>;
  sampleRows: Array<{
    rowNumber: number;
    values: Record<string, string>;
  }>;
}

export interface JournalBulkImportValidationResponseDto {
  uploadSessionId: string;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
  validationErrors: JournalBulkImportValidationErrorItem[];
  rowsPreview: JournalBulkImportRowPreview[];
}

export interface JournalBulkImportExecutionResponseDto {
  uploadSessionId: string;
  summaryMessage: string;
  totalDetectedRows: number;
  importedCount: number;
  rejectedCount: number;
  skippedEmptyRows: number;
  duplicateCount: number;
  validationErrors: JournalBulkImportValidationErrorItem[];
  rejectedRows: JournalBulkImportRowPreview[];
}

const journalBulkImportActionPayloadSchema = z.object({
  uploadSessionId: z
    .string()
    .trim()
    .min(1, "Upload session ID is required."),
  mappings: z.record(z.string(), z.string()),
});

/**
 * Normalizes spacing and casing to build a canonical `(year, title, journalName)`
 * duplicate-detection signature for academic journal records.
 */
export function buildJournalDuplicateKey(
  year: number,
  title: string,
  journalName: string
): string {
  const normTitle = title.trim().replace(/\s+/g, " ").toLowerCase();
  const normJournal = journalName.trim().replace(/\s+/g, " ").toLowerCase();
  return `${year}::${normTitle}::${normJournal}`;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Resolves the candidate string for URL-typed fields (`weblink`), preferring an embedded
 * Excel hyperlink URI if the visible anchor text itself is not an `http(s)` URL.
 */
function resolveUrlCellCandidate(cell: NormalizedExcelCellValue): string | null {
  if (cell.kind === "string") {
    if (isValidHttpUrl(cell.value)) {
      return cell.value;
    }
    if (cell.hyperlink && isValidHttpUrl(cell.hyperlink)) {
      return cell.hyperlink;
    }
    return cell.value;
  }
  return cellToTrimmedString(cell);
}

/**
 * Validates an individual Excel row independently against all Prisma `Journal` schema
 * and existing `journal.validation.ts` rules.
 */
function validateSingleMappedJournalRow(
  rowNumber: number,
  cells: Record<string, NormalizedExcelCellValue>,
  attrToColumn: Map<ImportableJournalAttribute, ParsedExcelColumn>,
  attributeMap: Map<ImportableJournalAttribute, JournalAttributeMetadata>
): {
  candidate: CreateJournalInput;
  errors: JournalBulkImportValidationErrorItem[];
} {
  const errors: JournalBulkImportValidationErrorItem[] = [];
  const candidate: CreateJournalInput = {
    year: 0,
    domain: "",
    title: "",
    authorFromCaimif: "",
    otherAuthors: null,
    journalName: "",
    publisher: null,
    indexing: null,
    quartile: null,
    weblink: null,
  };

  for (const [attrName, column] of attrToColumn.entries()) {
    const attrMeta = attributeMap.get(attrName)!;
    const cell = cells[column.key] ?? { kind: "empty", value: null };

    if (cell.kind === "error") {
      errors.push({
        rowNumber,
        columnName: column.header,
        journalAttribute: attrName,
        invalidValue: cell.value,
        reason: cell.reason,
      });
      continue;
    }

    if (cell.kind === "empty") {
      if (attrMeta.required) {
        errors.push({
          rowNumber,
          columnName: column.header,
          journalAttribute: attrName,
          invalidValue: "",
          reason: `Required field "${attrMeta.label}" cannot be empty.`,
        });
      }
      continue;
    }

    // Integer validation (`year`)
    if (attrMeta.type === "int") {
      let parsedYear: number | null = null;

      if (cell.kind === "number") {
        parsedYear = cell.value;
      } else if (cell.kind === "string" && /^-?\d+(\.\d+)?$/.test(cell.value)) {
        parsedYear = Number(cell.value);
      } else if (cell.kind === "date") {
        errors.push({
          rowNumber,
          columnName: column.header,
          journalAttribute: attrName,
          invalidValue: cell.value,
          reason: `Expected numeric year (${JOURNAL_MIN_YEAR}-${JOURNAL_MAX_YEAR}), received full date value.`,
        });
        continue;
      } else {
        errors.push({
          rowNumber,
          columnName: column.header,
          journalAttribute: attrName,
          invalidValue: formatCellForDisplay(cell),
          reason: `Year must be an integer between ${JOURNAL_MIN_YEAR} and ${JOURNAL_MAX_YEAR}.`,
        });
        continue;
      }

      if (
        !Number.isInteger(parsedYear) ||
        parsedYear < JOURNAL_MIN_YEAR ||
        parsedYear > JOURNAL_MAX_YEAR
      ) {
        errors.push({
          rowNumber,
          columnName: column.header,
          journalAttribute: attrName,
          invalidValue: String(parsedYear),
          reason: `Year must be an integer between ${JOURNAL_MIN_YEAR} and ${JOURNAL_MAX_YEAR}.`,
        });
        continue;
      }

      candidate.year = parsedYear;
      continue;
    }

    // URL validation (`weblink`)
    if (attrMeta.type === "url") {
      if (cell.kind === "boolean") {
        errors.push({
          rowNumber,
          columnName: column.header,
          journalAttribute: attrName,
          invalidValue: String(cell.value),
          reason: "weblink must be a valid http(s) URL.",
        });
        continue;
      }

      const urlCandidate = resolveUrlCellCandidate(cell);
      if (!urlCandidate) {
        continue;
      }

      if (urlCandidate.length > 65000) {
        errors.push({
          rowNumber,
          columnName: column.header,
          journalAttribute: attrName,
          invalidValue: `${urlCandidate.slice(0, 40)}...`,
          reason: `"${attrMeta.label}" exceeds maximum TEXT column size.`,
        });
        continue;
      }

      if (!isValidHttpUrl(urlCandidate)) {
        errors.push({
          rowNumber,
          columnName: column.header,
          journalAttribute: attrName,
          invalidValue: urlCandidate,
          reason: "weblink must be a valid http(s) URL.",
        });
        continue;
      }

      candidate.weblink = urlCandidate;
      continue;
    }

    // String attributes (`domain`, `title`, `authorFromCaimif`, `otherAuthors`, `journalName`, `publisher`, `indexing`, `quartile`)
    if (cell.kind === "boolean") {
      errors.push({
        rowNumber,
        columnName: column.header,
        journalAttribute: attrName,
        invalidValue: String(cell.value),
        reason: `Expected text value for "${attrMeta.label}", received boolean.`,
      });
      continue;
    }

    const strValue = cellToTrimmedString(cell);
    if (!strValue) {
      if (attrMeta.required) {
        errors.push({
          rowNumber,
          columnName: column.header,
          journalAttribute: attrName,
          invalidValue: "",
          reason: `Required field "${attrMeta.label}" cannot be empty.`,
        });
      }
      continue;
    }

    if (attrMeta.maxLength && strValue.length > attrMeta.maxLength) {
      errors.push({
        rowNumber,
        columnName: column.header,
        journalAttribute: attrName,
        invalidValue: `${strValue.slice(0, 40)}... (${strValue.length} chars)`,
        reason: `"${attrMeta.label}" exceeds maximum length of ${attrMeta.maxLength} characters.`,
      });
      continue;
    }

    if (strValue.length > 65000) {
      errors.push({
        rowNumber,
        columnName: column.header,
        journalAttribute: attrName,
        invalidValue: `${strValue.slice(0, 40)}...`,
        reason: `"${attrMeta.label}" exceeds maximum TEXT column size.`,
      });
      continue;
    }

    if (attrName === "domain") candidate.domain = strValue;
    else if (attrName === "title") candidate.title = strValue;
    else if (attrName === "authorFromCaimif") candidate.authorFromCaimif = strValue;
    else if (attrName === "otherAuthors") candidate.otherAuthors = strValue;
    else if (attrName === "journalName") candidate.journalName = strValue;
    else if (attrName === "publisher") candidate.publisher = strValue;
    else if (attrName === "indexing") candidate.indexing = strValue;
    else if (attrName === "quartile") candidate.quartile = strValue;
  }

  return { candidate, errors };
}

/**
 * Runs complete row-level validation, intra-file duplicate detection, and MySQL duplicate lookup
 * against an owned Journal upload session.
 */
async function evaluateJournalSessionImport(
  session: BulkImportSession,
  rawMappings: Record<string, string>
): Promise<{
  rowsPreview: JournalBulkImportRowPreview[];
  validPayloads: CreateJournalInput[];
  validationErrors: JournalBulkImportValidationErrorItem[];
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
}> {
  const attributeMap = getImportableJournalAttributeMap();
  const attrToColumn = validateMappedColumns(
    rawMappings,
    session.columns,
    attributeMap,
    "Journal"
  );

  const preliminaryRows = session.rows.map((row) => ({
    rowNumber: row.rowNumber,
    ...validateSingleMappedJournalRow(
      row.rowNumber,
      row.cells,
      attrToColumn,
      attributeMap
    ),
  }));

  const titleColumn = attrToColumn.get("title");
  const candidateYears = Array.from(
    new Set(
      preliminaryRows
        .map((r) => r.candidate.year)
        .filter(
          (yr) =>
            Number.isInteger(yr) &&
            yr >= JOURNAL_MIN_YEAR &&
            yr <= JOURNAL_MAX_YEAR
        )
    )
  );

  const existingRecords =
    await journalRepository.findExistingSignaturesByYears(candidateYears);
  const existingDbKeys = new Set(
    existingRecords.map((rec) =>
      buildJournalDuplicateKey(rec.year, rec.title, rec.journalName)
    )
  );
  const seenFileKeys = new Map<string, number>();

  const rowsPreview: JournalBulkImportRowPreview[] = [];
  const validPayloads: CreateJournalInput[] = [];
  const validationErrors: JournalBulkImportValidationErrorItem[] = [];

  let validCount = 0;
  let rejectedCount = 0;
  let duplicateCount = 0;

  for (const row of preliminaryRows) {
    const rowErrors = [...row.errors];
    let isDuplicate = false;

    const hasIdentityError = row.errors.some(
      (err) =>
        err.journalAttribute === "year" ||
        err.journalAttribute === "title" ||
        err.journalAttribute === "journalName"
    );

    if (
      !hasIdentityError &&
      row.candidate.year > 0 &&
      row.candidate.title &&
      row.candidate.journalName
    ) {
      const dupKey = buildJournalDuplicateKey(
        row.candidate.year,
        row.candidate.title,
        row.candidate.journalName
      );

      if (existingDbKeys.has(dupKey)) {
        isDuplicate = true;
        rowErrors.push({
          rowNumber: row.rowNumber,
          columnName: titleColumn?.header ?? "title",
          journalAttribute: "title",
          invalidValue: row.candidate.title,
          reason: `Duplicate journal record ("${row.candidate.title}", ${row.candidate.year}, ${row.candidate.journalName}) already exists in the database.`,
        });
      } else if (seenFileKeys.has(dupKey)) {
        isDuplicate = true;
        const firstRow = seenFileKeys.get(dupKey);
        rowErrors.push({
          rowNumber: row.rowNumber,
          columnName: titleColumn?.header ?? "title",
          journalAttribute: "title",
          invalidValue: row.candidate.title,
          reason: `Duplicate journal record within spreadsheet (matches row ${firstRow}).`,
        });
      } else {
        seenFileKeys.set(dupKey, row.rowNumber);
      }
    }

    if (rowErrors.length === 0) {
      validCount += 1;
      validPayloads.push(row.candidate);
      rowsPreview.push({
        rowNumber: row.rowNumber,
        status: "VALID",
        mappedValues: row.candidate,
        errors: [],
      });
    } else if (isDuplicate && row.errors.length === 0) {
      duplicateCount += 1;
      validationErrors.push(...rowErrors);
      rowsPreview.push({
        rowNumber: row.rowNumber,
        status: "DUPLICATE",
        mappedValues: row.candidate,
        errors: rowErrors,
      });
    } else {
      if (isDuplicate) {
        duplicateCount += 1;
      }
      rejectedCount += 1;
      validationErrors.push(...rowErrors);
      rowsPreview.push({
        rowNumber: row.rowNumber,
        status: isDuplicate ? "DUPLICATE" : "INVALID",
        mappedValues: row.candidate,
        errors: rowErrors,
      });
    }
  }

  return {
    rowsPreview,
    validPayloads,
    validationErrors,
    validCount,
    rejectedCount,
    duplicateCount,
  };
}

function buildJournalImportSummaryMessage(counts: {
  importedCount: number;
  rejectedCount: number;
  duplicateCount: number;
}): string {
  if (counts.importedCount === 0) {
    return `No valid journal records were imported. ${counts.rejectedCount} record${counts.rejectedCount === 1 ? "" : "s"} rejected, and ${counts.duplicateCount} duplicate record${counts.duplicateCount === 1 ? "" : "s"} skipped.`;
  }

  return `Journal import completed successfully. ${counts.importedCount} record${counts.importedCount === 1 ? "" : "s"} imported, ${counts.rejectedCount} record${counts.rejectedCount === 1 ? "" : "s"} rejected, and ${counts.duplicateCount} duplicate record${counts.duplicateCount === 1 ? "" : "s"} skipped.`;
}

/**
 * Validates JSON body shape for `/api/journals/bulk-import/validate` and `/execute`.
 */
export function parseJournalBulkImportActionBody(rawBody: unknown): {
  uploadSessionId: string;
  mappings: Record<string, string>;
} {
  const parsed = journalBulkImportActionPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message ?? "Invalid bulk import request payload.",
      parsed.error.issues
    );
  }
  return parsed.data;
}

/**
 * Service layer coordinating ExcelJS parsing, guaranteed temporary file cleanup,
 * Prisma-driven mapping validation, and transactional Journal bulk import execution.
 */
export const journalBulkImportService = {
  /**
   * Returns importable Journal attributes derived dynamically from Prisma's `Journal` model.
   */
  getJournalImportSchema(): JournalAttributeMetadata[] {
    return getImportableJournalAttributes();
  },

  /**
   * Parses a temporary `.xlsx` or `.csv` file uploaded via Multer, extracts dynamic headers & rows,
   * creates a user-scoped import session, and unconditionally removes the temp file in `finally`.
   */
  async parseExcelUpload(
    upload: ParsedExcelUpload,
    userId: string
  ): Promise<JournalBulkImportParseResponseDto> {
    try {
      const attributes = getImportableJournalAttributes();
      const parsed = await parseSpreadsheetWorkbook(
        upload.tempFilePath,
        upload.fileType,
        attributes
      );

      const session = createBulkImportSession({
        domain: "journal",
        userId,
        fileName: upload.originalName,
        sheetName: parsed.sheetName,
        headerRowNumber: parsed.headerRowNumber,
        totalDetectedRows: parsed.totalDetectedRows,
        skippedEmptyRows: parsed.skippedEmptyRows,
        columns: parsed.columns,
        rows: parsed.rows,
      });

      const sampleRows = parsed.rows.slice(0, 10).map((row) => {
        const values: Record<string, string> = {};
        for (const col of parsed.columns) {
          values[col.key] = formatCellForDisplay(row.cells[col.key]);
        }
        return { rowNumber: row.rowNumber, values };
      });

      return {
        uploadSessionId: session.id,
        fileName: session.fileName,
        sheetName: session.sheetName,
        headerRowNumber: session.headerRowNumber,
        totalDetectedRows: session.totalDetectedRows,
        skippedEmptyRows: session.skippedEmptyRows,
        columns: session.columns,
        journalAttributes: attributes,
        suggestedMappings: parsed.suggestedMappings,
        sampleRows,
      };
    } finally {
      await cleanupTempExcelFile(upload.tempFilePath);
    }
  },

  /**
   * Pre-validates mapped Journal rows without inserting any records into MySQL.
   */
  async validateMappedRows(params: {
    uploadSessionId: string;
    userId: string;
    mappings: Record<string, string>;
  }): Promise<JournalBulkImportValidationResponseDto> {
    const session = getOwnedBulkImportSession(
      params.uploadSessionId,
      params.userId,
      "journal"
    );
    const evaluated = await evaluateJournalSessionImport(session, params.mappings);

    return {
      uploadSessionId: session.id,
      totalDetectedRows: session.totalDetectedRows,
      skippedEmptyRows: session.skippedEmptyRows,
      validCount: evaluated.validCount,
      rejectedCount: evaluated.rejectedCount,
      duplicateCount: evaluated.duplicateCount,
      validationErrors: evaluated.validationErrors,
      rowsPreview: evaluated.rowsPreview,
    };
  },

  /**
   * Executes backend validation and atomically persists all valid non-duplicate Journal rows,
   * preventing duplicate execution for the same upload session.
   */
  async executeBulkImport(params: {
    uploadSessionId: string;
    userId: string;
    mappings: Record<string, string>;
  }): Promise<JournalBulkImportExecutionResponseDto> {
    const session = acquireBulkImportExecutionLock(
      params.uploadSessionId,
      params.userId,
      "journal"
    );

    let consumed = false;
    try {
      const evaluated = await evaluateJournalSessionImport(session, params.mappings);

      if (evaluated.validPayloads.length === 0) {
        completeBulkImportSession(session.id);
        consumed = true;

        return {
          uploadSessionId: session.id,
          summaryMessage: buildJournalImportSummaryMessage({
            importedCount: 0,
            rejectedCount: evaluated.rejectedCount,
            duplicateCount: evaluated.duplicateCount,
          }),
          totalDetectedRows: session.totalDetectedRows,
          importedCount: 0,
          rejectedCount: evaluated.rejectedCount,
          skippedEmptyRows: session.skippedEmptyRows,
          duplicateCount: evaluated.duplicateCount,
          validationErrors: evaluated.validationErrors,
          rejectedRows: evaluated.rowsPreview.filter((r) => r.status !== "VALID"),
        };
      }

      const txResult = await journalRepository.createManyTransactional(
        evaluated.validPayloads,
        buildJournalDuplicateKey
      );

      // Mark any rows caught concurrently inside the transaction as duplicates
      const concurrentSet = new Set(txResult.concurrentDuplicateKeys);
      const finalRowsPreview = evaluated.rowsPreview.map((row) => {
        if (row.status !== "VALID") return row;

        const key = buildJournalDuplicateKey(
          row.mappedValues.year,
          row.mappedValues.title,
          row.mappedValues.journalName
        );
        if (!concurrentSet.has(key)) {
          return row;
        }

        const dupError: JournalBulkImportValidationErrorItem = {
          rowNumber: row.rowNumber,
          columnName: "title",
          journalAttribute: "title",
          invalidValue: row.mappedValues.title,
          reason: `Concurrent duplicate journal record ("${row.mappedValues.title}", ${row.mappedValues.year}) already exists in the database.`,
        };
        return {
          ...row,
          status: "DUPLICATE" as const,
          errors: [dupError],
        };
      });

      const finalValidationErrors = finalRowsPreview.flatMap((r) => r.errors);
      const finalDuplicateCount = evaluated.duplicateCount + concurrentSet.size;

      completeBulkImportSession(session.id);
      consumed = true;

      return {
        uploadSessionId: session.id,
        summaryMessage: buildJournalImportSummaryMessage({
          importedCount: txResult.importedCount,
          rejectedCount: evaluated.rejectedCount,
          duplicateCount: finalDuplicateCount,
        }),
        totalDetectedRows: session.totalDetectedRows,
        importedCount: txResult.importedCount,
        rejectedCount: evaluated.rejectedCount,
        skippedEmptyRows: session.skippedEmptyRows,
        duplicateCount: finalDuplicateCount,
        validationErrors: finalValidationErrors,
        rejectedRows: finalRowsPreview.filter((r) => r.status !== "VALID"),
      };
    } catch (error: unknown) {
      if (isPrismaUniqueConstraintError(error)) {
        throw new ConflictError(
          "A duplicate journal record prevented batch insertion. Please re-validate and retry."
        );
      }
      throw error;
    } finally {
      if (!consumed) {
        releaseBulkImportExecutionLock(session.id);
      }
    }
  },
};
