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
  normalizeDuplicateToken,
  parseBulkImportActionBody,
  validateIntCellValue,
  validateStringCellValue,
  validateUrlCellValue,
  type RowFieldError,
} from "@/server/utils/bulkImport/bulkImportValidation";
import {
  formatCellForDisplay,
  parseSpreadsheetWorkbook,
  validateMappedColumns,
  type NormalizedExcelCellValue,
  type ParsedExcelColumn,
} from "@/server/utils/bulkImport/excelWorkbookParser";
import { ConflictError } from "@/server/utils/errors/AppError";
import { isPrismaUniqueConstraintError } from "@/server/utils/errors/prismaErrors";
import {
  CONFERENCE_MAX_YEAR,
  CONFERENCE_MIN_YEAR,
} from "./conference.constants";
import { conferenceRepository } from "./conference.repository";
import type { CreateConferenceInput } from "./conference.types";
import {
  getImportableConferenceAttributeMap,
  getImportableConferenceAttributes,
  type ConferenceAttributeMetadata,
  type ImportableConferenceAttribute,
} from "./conferenceBulkImport.schema";

export interface ConferenceBulkImportValidationErrorItem {
  rowNumber: number;
  columnName: string;
  conferenceAttribute: ImportableConferenceAttribute | "";
  invalidValue: string;
  reason: string;
}

export type ConferenceBulkImportRowStatus = "VALID" | "INVALID" | "DUPLICATE";

export interface ConferenceBulkImportRowPreview {
  rowNumber: number;
  status: ConferenceBulkImportRowStatus;
  mappedValues: CreateConferenceInput;
  errors: ConferenceBulkImportValidationErrorItem[];
}

export interface ConferenceBulkImportParseResponseDto {
  uploadSessionId: string;
  fileName: string;
  sheetName: string;
  headerRowNumber: number;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  columns: ParsedExcelColumn[];
  conferenceAttributes: ConferenceAttributeMetadata[];
  suggestedMappings: Record<string, ImportableConferenceAttribute>;
  sampleRows: Array<{
    rowNumber: number;
    values: Record<string, string>;
  }>;
}

export interface ConferenceBulkImportValidationResponseDto {
  uploadSessionId: string;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
  validationErrors: ConferenceBulkImportValidationErrorItem[];
  rowsPreview: ConferenceBulkImportRowPreview[];
}

export interface ConferenceBulkImportExecutionResponseDto {
  uploadSessionId: string;
  summaryMessage: string;
  totalDetectedRows: number;
  importedCount: number;
  rejectedCount: number;
  skippedEmptyRows: number;
  duplicateCount: number;
  validationErrors: ConferenceBulkImportValidationErrorItem[];
  rejectedRows: ConferenceBulkImportRowPreview[];
}

export { parseBulkImportActionBody as parseConferenceBulkImportActionBody };

/**
 * Normalizes spacing and casing to build a canonical `(year, title, conferenceName)`
 * duplicate-detection signature for conference paper records.
 */
export function buildConferenceDuplicateKey(
  year: number,
  title: string,
  conferenceName: string
): string {
  return `${year}::${normalizeDuplicateToken(title)}::${normalizeDuplicateToken(conferenceName)}`;
}

function toConferenceFieldError(
  err: RowFieldError
): ConferenceBulkImportValidationErrorItem {
  return {
    rowNumber: err.rowNumber,
    columnName: err.columnName,
    conferenceAttribute: err.attributeName as ImportableConferenceAttribute,
    invalidValue: err.invalidValue,
    reason: err.reason,
  };
}

/**
 * Validates an individual Excel row independently against all Prisma `Conference` schema
 * and existing `conference.validation.ts` rules.
 */
function validateSingleMappedConferenceRow(
  rowNumber: number,
  cells: Record<string, NormalizedExcelCellValue>,
  attrToColumn: Map<ImportableConferenceAttribute, ParsedExcelColumn>,
  attributeMap: Map<ImportableConferenceAttribute, ConferenceAttributeMetadata>
): {
  candidate: CreateConferenceInput;
  errors: ConferenceBulkImportValidationErrorItem[];
} {
  const errors: ConferenceBulkImportValidationErrorItem[] = [];
  const candidate: CreateConferenceInput = {
    year: 0,
    domain: "",
    title: "",
    authorFromCaimif: "",
    otherAuthors: null,
    conferenceName: "",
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
        conferenceAttribute: attrName,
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
          conferenceAttribute: attrName,
          invalidValue: "",
          reason: `Required field "${attrMeta.label}" cannot be empty.`,
        });
      }
      continue;
    }

    if (attrMeta.type === "int") {
      const result = validateIntCellValue({
        rowNumber,
        columnName: column.header,
        attributeName: attrName,
        label: attrMeta.label,
        cell,
        minValue: CONFERENCE_MIN_YEAR,
        maxValue: CONFERENCE_MAX_YEAR,
      });
      if (result.error) {
        errors.push(toConferenceFieldError(result.error));
      } else if (result.value !== null) {
        candidate.year = result.value;
      }
      continue;
    }

    if (attrMeta.type === "url") {
      const result = validateUrlCellValue({
        rowNumber,
        columnName: column.header,
        attributeName: attrName,
        label: attrMeta.label,
        cell,
        required: attrMeta.required,
      });
      if (result.error) {
        errors.push(toConferenceFieldError(result.error));
      } else {
        candidate.weblink = result.value;
      }
      continue;
    }

    const strResult = validateStringCellValue({
      rowNumber,
      columnName: column.header,
      attributeName: attrName,
      label: attrMeta.label,
      cell,
      required: attrMeta.required,
      maxLength: attrMeta.maxLength,
    });
    if (strResult.error) {
      errors.push(toConferenceFieldError(strResult.error));
      continue;
    }

    if (strResult.value !== null) {
      if (attrName === "domain") candidate.domain = strResult.value;
      else if (attrName === "title") candidate.title = strResult.value;
      else if (attrName === "authorFromCaimif") {
        candidate.authorFromCaimif = strResult.value;
      } else if (attrName === "otherAuthors") {
        candidate.otherAuthors = strResult.value;
      } else if (attrName === "conferenceName") {
        candidate.conferenceName = strResult.value;
      } else if (attrName === "publisher") {
        candidate.publisher = strResult.value;
      } else if (attrName === "indexing") {
        candidate.indexing = strResult.value;
      } else if (attrName === "quartile") {
        candidate.quartile = strResult.value;
      }
    }
  }

  return { candidate, errors };
}

/**
 * Runs complete row-level validation, intra-file duplicate detection, and MySQL duplicate lookup
 * against an owned Conference upload session.
 */
async function evaluateConferenceSessionImport(
  session: BulkImportSession,
  rawMappings: Record<string, string>
): Promise<{
  rowsPreview: ConferenceBulkImportRowPreview[];
  validPayloads: CreateConferenceInput[];
  validationErrors: ConferenceBulkImportValidationErrorItem[];
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
}> {
  const attributeMap = getImportableConferenceAttributeMap();
  const attrToColumn = validateMappedColumns(
    rawMappings,
    session.columns,
    attributeMap,
    "Conference"
  );

  const preliminaryRows = session.rows.map((row) => ({
    rowNumber: row.rowNumber,
    ...validateSingleMappedConferenceRow(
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
            yr >= CONFERENCE_MIN_YEAR &&
            yr <= CONFERENCE_MAX_YEAR
        )
    )
  );

  const existingRecords =
    await conferenceRepository.findExistingSignaturesByYears(candidateYears);
  const existingDbKeys = new Set(
    existingRecords.map((rec) =>
      buildConferenceDuplicateKey(rec.year, rec.title, rec.conferenceName)
    )
  );
  const seenFileKeys = new Map<string, number>();

  const rowsPreview: ConferenceBulkImportRowPreview[] = [];
  const validPayloads: CreateConferenceInput[] = [];
  const validationErrors: ConferenceBulkImportValidationErrorItem[] = [];

  let validCount = 0;
  let rejectedCount = 0;
  let duplicateCount = 0;

  for (const row of preliminaryRows) {
    const rowErrors = [...row.errors];
    let isDuplicate = false;

    const hasIdentityError = row.errors.some(
      (err) =>
        err.conferenceAttribute === "year" ||
        err.conferenceAttribute === "title" ||
        err.conferenceAttribute === "conferenceName"
    );

    if (
      !hasIdentityError &&
      row.candidate.year > 0 &&
      row.candidate.title &&
      row.candidate.conferenceName
    ) {
      const dupKey = buildConferenceDuplicateKey(
        row.candidate.year,
        row.candidate.title,
        row.candidate.conferenceName
      );

      if (existingDbKeys.has(dupKey)) {
        isDuplicate = true;
        rowErrors.push({
          rowNumber: row.rowNumber,
          columnName: titleColumn?.header ?? "title",
          conferenceAttribute: "title",
          invalidValue: row.candidate.title,
          reason: `Duplicate conference record ("${row.candidate.title}", ${row.candidate.year}, ${row.candidate.conferenceName}) already exists in the database.`,
        });
      } else if (seenFileKeys.has(dupKey)) {
        isDuplicate = true;
        const firstRow = seenFileKeys.get(dupKey);
        rowErrors.push({
          rowNumber: row.rowNumber,
          columnName: titleColumn?.header ?? "title",
          conferenceAttribute: "title",
          invalidValue: row.candidate.title,
          reason: `Duplicate conference record within spreadsheet (matches row ${firstRow}).`,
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

function buildConferenceImportSummaryMessage(counts: {
  importedCount: number;
  rejectedCount: number;
  duplicateCount: number;
}): string {
  if (counts.importedCount === 0) {
    return `No valid conference records were imported. ${counts.rejectedCount} record${counts.rejectedCount === 1 ? "" : "s"} rejected, and ${counts.duplicateCount} duplicate record${counts.duplicateCount === 1 ? "" : "s"} skipped.`;
  }

  return `Conference import completed successfully. ${counts.importedCount} record${counts.importedCount === 1 ? "" : "s"} imported, ${counts.rejectedCount} record${counts.rejectedCount === 1 ? "" : "s"} rejected, and ${counts.duplicateCount} duplicate record${counts.duplicateCount === 1 ? "" : "s"} skipped.`;
}

/**
 * Service layer coordinating ExcelJS parsing, guaranteed temporary file cleanup,
 * Prisma-driven mapping validation, and transactional Conference bulk import execution.
 */
export const conferenceBulkImportService = {
  /**
   * Returns importable Conference attributes derived dynamically from Prisma's `Conference` model.
   */
  getConferenceImportSchema(): ConferenceAttributeMetadata[] {
    return getImportableConferenceAttributes();
  },

  /**
   * Parses a temporary `.xlsx` or `.csv` file uploaded via Multer, extracts dynamic headers & rows,
   * creates a user-scoped import session, and unconditionally removes the temp file in `finally`.
   */
  async parseExcelUpload(
    upload: ParsedExcelUpload,
    userId: string
  ): Promise<ConferenceBulkImportParseResponseDto> {
    try {
      const attributes = getImportableConferenceAttributes();
      const parsed = await parseSpreadsheetWorkbook(
        upload.tempFilePath,
        upload.fileType,
        attributes
      );

      const session = createBulkImportSession({
        domain: "conference",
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
        conferenceAttributes: attributes,
        suggestedMappings: parsed.suggestedMappings,
        sampleRows,
      };
    } finally {
      await cleanupTempExcelFile(upload.tempFilePath);
    }
  },

  /**
   * Pre-validates mapped Conference rows without inserting any records into MySQL.
   */
  async validateMappedRows(params: {
    uploadSessionId: string;
    userId: string;
    mappings: Record<string, string>;
  }): Promise<ConferenceBulkImportValidationResponseDto> {
    const session = getOwnedBulkImportSession(
      params.uploadSessionId,
      params.userId,
      "conference"
    );
    const evaluated = await evaluateConferenceSessionImport(
      session,
      params.mappings
    );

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
   * Executes backend validation and atomically persists all valid non-duplicate Conference rows,
   * preventing duplicate execution for the same upload session.
   */
  async executeBulkImport(params: {
    uploadSessionId: string;
    userId: string;
    mappings: Record<string, string>;
  }): Promise<ConferenceBulkImportExecutionResponseDto> {
    const session = acquireBulkImportExecutionLock(
      params.uploadSessionId,
      params.userId,
      "conference"
    );

    let consumed = false;
    try {
      const evaluated = await evaluateConferenceSessionImport(
        session,
        params.mappings
      );

      if (evaluated.validPayloads.length === 0) {
        completeBulkImportSession(session.id);
        consumed = true;

        return {
          uploadSessionId: session.id,
          summaryMessage: buildConferenceImportSummaryMessage({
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

      const txResult = await conferenceRepository.createManyTransactional(
        evaluated.validPayloads,
        buildConferenceDuplicateKey
      );

      // Mark any rows caught concurrently inside the transaction as duplicates
      const concurrentSet = new Set(txResult.concurrentDuplicateKeys);
      const finalRowsPreview = evaluated.rowsPreview.map((row) => {
        if (row.status !== "VALID") return row;

        const key = buildConferenceDuplicateKey(
          row.mappedValues.year,
          row.mappedValues.title,
          row.mappedValues.conferenceName
        );
        if (!concurrentSet.has(key)) {
          return row;
        }

        const dupError: ConferenceBulkImportValidationErrorItem = {
          rowNumber: row.rowNumber,
          columnName: "title",
          conferenceAttribute: "title",
          invalidValue: row.mappedValues.title,
          reason: `Concurrent duplicate conference record ("${row.mappedValues.title}", ${row.mappedValues.year}) already exists in the database.`,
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
        summaryMessage: buildConferenceImportSummaryMessage({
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
          "A duplicate conference record prevented batch insertion. Please re-validate and retry."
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
