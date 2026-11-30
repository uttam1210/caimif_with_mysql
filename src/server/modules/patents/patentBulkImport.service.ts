import { z } from "zod";
import {
  cleanupTempExcelFile,
  type ParsedExcelUpload,
} from "@/server/middlewares/excelMulterUpload";
import {
  ConflictError,
  ValidationError,
} from "@/server/utils/errors/AppError";
import { isPrismaUniqueConstraintError } from "@/server/utils/errors/prismaErrors";
import { PatentStatus } from "../../../../prisma/generated/prisma/client";
import { PATENT_MAX_YEAR, PATENT_MIN_YEAR } from "./patents.constants";
import { patentsRepository } from "./patents.repository";
import type { CreatePatentInput } from "./patents.types";
import {
  parsePatentExcelWorkbook,
  type NormalizedExcelCellValue,
  type ParsedExcelColumn,
} from "./patentBulkImport.parser";
import {
  getImportablePatentAttributeMap,
  getImportablePatentAttributes,
  type ImportablePatentAttribute,
  type PatentAttributeMetadata,
} from "./patentBulkImport.schema";
import {
  acquireImportExecutionLock,
  completeImportSession,
  createImportSession,
  getOwnedImportSession,
  releaseImportExecutionLock,
  type PatentBulkImportSession,
} from "./patentBulkImport.store";

export interface BulkImportValidationErrorItem {
  rowNumber: number;
  columnName: string;
  patentAttribute: ImportablePatentAttribute | "";
  invalidValue: string;
  reason: string;
}

export type BulkImportRowStatus = "VALID" | "INVALID" | "DUPLICATE";

export interface BulkImportRowPreview {
  rowNumber: number;
  status: BulkImportRowStatus;
  mappedValues: CreatePatentInput;
  errors: BulkImportValidationErrorItem[];
}

export interface BulkImportParseResponseDto {
  uploadSessionId: string;
  fileName: string;
  sheetName: string;
  headerRowNumber: number;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  columns: ParsedExcelColumn[];
  patentAttributes: PatentAttributeMetadata[];
  suggestedMappings: Record<string, ImportablePatentAttribute>;
  sampleRows: Array<{
    rowNumber: number;
    values: Record<string, string>;
  }>;
}

export interface BulkImportValidationResponseDto {
  uploadSessionId: string;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
  validationErrors: BulkImportValidationErrorItem[];
  rowsPreview: BulkImportRowPreview[];
}

export interface BulkImportExecutionResponseDto {
  uploadSessionId: string;
  summaryMessage: string;
  totalDetectedRows: number;
  importedCount: number;
  rejectedCount: number;
  skippedEmptyRows: number;
  duplicateCount: number;
  validationErrors: BulkImportValidationErrorItem[];
  rejectedRows: BulkImportRowPreview[];
}

const bulkImportActionPayloadSchema = z.object({
  uploadSessionId: z
    .string()
    .trim()
    .min(1, "Upload session ID is required."),
  mappings: z.record(z.string(), z.string()),
});

function formatCellForDisplay(cell: NormalizedExcelCellValue): string {
  if (cell.kind === "empty") return "";
  return String(cell.value);
}

function cellToTrimmedString(cell: NormalizedExcelCellValue): string | null {
  if (cell.kind === "empty") return null;
  if (cell.kind === "string") return cell.value;
  if (cell.kind === "number" || cell.kind === "boolean") {
    return String(cell.value);
  }
  if (cell.kind === "date") {
    return cell.value;
  }
  return null;
}

/**
 * Validates and normalizes client-submitted Excel column -> Patent attribute mappings on the server.
 */
function validateBackendMappings(
  rawMappings: Record<string, string>,
  columns: ParsedExcelColumn[]
): Map<ImportablePatentAttribute, ParsedExcelColumn> {
  const attributeMap = getImportablePatentAttributeMap();
  const columnMap = new Map(columns.map((col) => [col.key, col]));
  const attrToColumn = new Map<ImportablePatentAttribute, ParsedExcelColumn>();

  for (const [columnKey, rawAttr] of Object.entries(rawMappings)) {
    const trimmedAttr = rawAttr.trim();
    if (!trimmedAttr) {
      continue;
    }

    const excelColumn = columnMap.get(columnKey);
    if (!excelColumn) {
      throw new ValidationError(
        `Unknown Excel column key "${columnKey}" supplied in mapping.`
      );
    }

    if (excelColumn.isDuplicateHeader) {
      throw new ValidationError(
        `Column "${excelColumn.header}" appears multiple times in the Excel header row and cannot be ambiguously mapped.`
      );
    }

    const attrMeta = attributeMap.get(trimmedAttr as ImportablePatentAttribute);
    if (!attrMeta) {
      throw new ValidationError(
        `Invalid Patent attribute "${trimmedAttr}" in column mapping.`
      );
    }

    if (attrToColumn.has(attrMeta.name)) {
      throw new ValidationError(
        `Multiple Excel columns cannot map to the same Patent attribute "${attrMeta.label}".`
      );
    }

    attrToColumn.set(attrMeta.name, excelColumn);
  }

  // Verify every mandatory Prisma Patent attribute is mapped
  for (const attr of attributeMap.values()) {
    if (attr.required && !attrToColumn.has(attr.name)) {
      throw new ValidationError(
        `Mandatory Patent attribute "${attr.label}" must be mapped before proceeding.`
      );
    }
  }

  return attrToColumn;
}

/**
 * Validates an individual Excel row independently against all Patent model constraints.
 */
function validateSingleMappedRow(
  rowNumber: number,
  cells: Record<string, NormalizedExcelCellValue>,
  attrToColumn: Map<ImportablePatentAttribute, ParsedExcelColumn>,
  attributeMap: Map<ImportablePatentAttribute, PatentAttributeMetadata>
): {
  candidate: CreatePatentInput;
  errors: BulkImportValidationErrorItem[];
} {
  const errors: BulkImportValidationErrorItem[] = [];
  const candidate: CreatePatentInput = {
    year: null,
    domain: null,
    title: "",
    status: null,
    nameOfInventors: null,
    patentAgency: null,
    country: null,
    grantNumber: null,
  };

  for (const [attrName, column] of attrToColumn.entries()) {
    const attrMeta = attributeMap.get(attrName)!;
    const cell = cells[column.key] ?? { kind: "empty", value: null };

    if (cell.kind === "error") {
      errors.push({
        rowNumber,
        columnName: column.header,
        patentAttribute: attrName,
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
          patentAttribute: attrName,
          invalidValue: "",
          reason: `Required field "${attrMeta.label}" cannot be empty.`,
        });
      }
      continue;
    }

    // Type-specific validation aligned strictly with `prisma/models/patents.prisma`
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
          patentAttribute: attrName,
          invalidValue: cell.value,
          reason: `Expected numeric year (${PATENT_MIN_YEAR}-${PATENT_MAX_YEAR}), received full date value.`,
        });
        continue;
      } else {
        errors.push({
          rowNumber,
          columnName: column.header,
          patentAttribute: attrName,
          invalidValue: formatCellForDisplay(cell),
          reason: `Year must be an integer between ${PATENT_MIN_YEAR} and ${PATENT_MAX_YEAR}.`,
        });
        continue;
      }

      if (
        !Number.isInteger(parsedYear) ||
        parsedYear < PATENT_MIN_YEAR ||
        parsedYear > PATENT_MAX_YEAR
      ) {
        errors.push({
          rowNumber,
          columnName: column.header,
          patentAttribute: attrName,
          invalidValue: String(parsedYear),
          reason: `Year must be an integer between ${PATENT_MIN_YEAR} and ${PATENT_MAX_YEAR}.`,
        });
        continue;
      }

      candidate.year = parsedYear;
      continue;
    }

    if (attrMeta.type === "enum") {
      const rawText = cellToTrimmedString(cell);
      if (!rawText) {
        errors.push({
          rowNumber,
          columnName: column.header,
          patentAttribute: attrName,
          invalidValue: formatCellForDisplay(cell),
          reason: "Invalid status cell type.",
        });
        continue;
      }

      const upperStatus = rawText.toUpperCase();
      if (
        upperStatus !== PatentStatus.PUBLISHED &&
        upperStatus !== PatentStatus.GRANTED
      ) {
        errors.push({
          rowNumber,
          columnName: column.header,
          patentAttribute: attrName,
          invalidValue: rawText,
          reason: `Status must be either "${PatentStatus.PUBLISHED}" or "${PatentStatus.GRANTED}".`,
        });
        continue;
      }

      candidate.status = upperStatus;
      continue;
    }

    // String attributes (`title`, `domain`, `nameOfInventors`, `patentAgency`, `country`, `grantNumber`)
    if (cell.kind === "boolean") {
      errors.push({
        rowNumber,
        columnName: column.header,
        patentAttribute: attrName,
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
          patentAttribute: attrName,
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
        patentAttribute: attrName,
        invalidValue: `${strValue.slice(0, 40)}... (${strValue.length} chars)`,
        reason: `"${attrMeta.label}" exceeds maximum length of ${attrMeta.maxLength} characters.`,
      });
      continue;
    }

    // Enforce sensible guard on TEXT columns (title, nameOfInventors)
    if (strValue.length > 65000) {
      errors.push({
        rowNumber,
        columnName: column.header,
        patentAttribute: attrName,
        invalidValue: `${strValue.slice(0, 40)}...`,
        reason: `"${attrMeta.label}" exceeds maximum TEXT column size.`,
      });
      continue;
    }

    if (attrName === "title") candidate.title = strValue;
    else if (attrName === "domain") candidate.domain = strValue;
    else if (attrName === "nameOfInventors") candidate.nameOfInventors = strValue;
    else if (attrName === "patentAgency") candidate.patentAgency = strValue;
    else if (attrName === "country") candidate.country = strValue;
    else if (attrName === "grantNumber") candidate.grantNumber = strValue;
  }

  return { candidate, errors };
}

/**
 * Runs complete row-level validation, intra-file duplicate detection, and MySQL unique-constraint lookup
 * against an owned upload session.
 */
async function evaluateSessionImport(
  session: PatentBulkImportSession,
  rawMappings: Record<string, string>
): Promise<{
  rowsPreview: BulkImportRowPreview[];
  validPayloads: CreatePatentInput[];
  validationErrors: BulkImportValidationErrorItem[];
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
}> {
  const attrToColumn = validateBackendMappings(rawMappings, session.columns);
  const attributeMap = getImportablePatentAttributeMap();

  const preliminaryRows = session.rows.map((row) => ({
    rowNumber: row.rowNumber,
    ...validateSingleMappedRow(row.rowNumber, row.cells, attrToColumn, attributeMap),
  }));

  // Collect valid candidate `grantNumber` values to check DB uniqueness in one batch query
  const grantColumn = attrToColumn.get("grantNumber");
  const candidateGrants = Array.from(
    new Set(
      preliminaryRows
        .map((r) => r.candidate.grantNumber)
        .filter((val): val is string => typeof val === "string" && val.length > 0)
    )
  );

  const existingDbGrants = new Set(
    await patentsRepository.findExistingGrantNumbers(candidateGrants)
  );
  const seenFileGrants = new Map<string, number>();

  const rowsPreview: BulkImportRowPreview[] = [];
  const validPayloads: CreatePatentInput[] = [];
  const validationErrors: BulkImportValidationErrorItem[] = [];

  let validCount = 0;
  let rejectedCount = 0;
  let duplicateCount = 0;

  for (const row of preliminaryRows) {
    const rowErrors = [...row.errors];
    let isDuplicate = false;

    const grantNum = row.candidate.grantNumber;
    if (grantNum) {
      if (existingDbGrants.has(grantNum)) {
        isDuplicate = true;
        rowErrors.push({
          rowNumber: row.rowNumber,
          columnName: grantColumn?.header ?? "grantNumber",
          patentAttribute: "grantNumber",
          invalidValue: grantNum,
          reason: `Duplicate grant number "${grantNum}" already exists in the database.`,
        });
      } else if (seenFileGrants.has(grantNum)) {
        isDuplicate = true;
        const firstRow = seenFileGrants.get(grantNum);
        rowErrors.push({
          rowNumber: row.rowNumber,
          columnName: grantColumn?.header ?? "grantNumber",
          patentAttribute: "grantNumber",
          invalidValue: grantNum,
          reason: `Duplicate grant number "${grantNum}" within Excel file (already appeared on row ${firstRow}).`,
        });
      } else {
        seenFileGrants.set(grantNum, row.rowNumber);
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

function buildImportSummaryMessage(counts: {
  importedCount: number;
  rejectedCount: number;
  duplicateCount: number;
}): string {
  if (counts.importedCount === 0) {
    return `No valid patent records were imported. ${counts.rejectedCount} record${counts.rejectedCount === 1 ? "" : "s"} rejected, and ${counts.duplicateCount} duplicate record${counts.duplicateCount === 1 ? "" : "s"} skipped.`;
  }

  return `Patent import completed successfully. ${counts.importedCount} record${counts.importedCount === 1 ? "" : "s"} imported, ${counts.rejectedCount} record${counts.rejectedCount === 1 ? "" : "s"} rejected, and ${counts.duplicateCount} duplicate record${counts.duplicateCount === 1 ? "" : "s"} skipped.`;
}

/**
 * Validates JSON body shape for `/bulk-import/validate` and `/bulk-import/execute`.
 */
export function parseBulkImportActionBody(rawBody: unknown): {
  uploadSessionId: string;
  mappings: Record<string, string>;
} {
  const parsed = bulkImportActionPayloadSchema.safeParse(rawBody);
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
 * Prisma-driven mapping validation, and transactional Patent bulk import execution.
 */
export const patentBulkImportService = {
  /**
   * Returns importable Patent attributes derived dynamically from Prisma's `Patent` schema.
   */
  getPatentImportSchema(): PatentAttributeMetadata[] {
    return getImportablePatentAttributes();
  },

  /**
   * Parses the temporary `.xlsx` uploaded via Multer, extracts dynamic headers & rows,
   * creates a user-scoped import session, and unconditionally deletes the temp file in `finally`.
   */
  async parseExcelUpload(
    upload: ParsedExcelUpload,
    userId: string
  ): Promise<BulkImportParseResponseDto> {
    try {
      const parsed = await parsePatentExcelWorkbook(
        upload.tempFilePath,
        upload.fileType
      );

      const session = createImportSession({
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
        patentAttributes: getImportablePatentAttributes(),
        suggestedMappings: parsed.suggestedMappings,
        sampleRows,
      };
    } finally {
      await cleanupTempExcelFile(upload.tempFilePath);
    }
  },

  /**
   * Pre-validates mapped rows without inserting any records into MySQL.
   */
  async validateMappedRows(params: {
    uploadSessionId: string;
    userId: string;
    mappings: Record<string, string>;
  }): Promise<BulkImportValidationResponseDto> {
    const session = getOwnedImportSession(params.uploadSessionId, params.userId);
    const evaluated = await evaluateSessionImport(session, params.mappings);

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
   * Executes backend validation and atomically persists all valid non-duplicate Patent rows,
   * preventing duplicate execution for the same upload session.
   */
  async executeBulkImport(params: {
    uploadSessionId: string;
    userId: string;
    mappings: Record<string, string>;
  }): Promise<BulkImportExecutionResponseDto> {
    const session = acquireImportExecutionLock(
      params.uploadSessionId,
      params.userId
    );

    let consumed = false;
    try {
      const evaluated = await evaluateSessionImport(session, params.mappings);

      if (evaluated.validPayloads.length === 0) {
        completeImportSession(session.id);
        consumed = true;

        return {
          uploadSessionId: session.id,
          summaryMessage: buildImportSummaryMessage({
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

      const txResult = await patentsRepository.createManyTransactional(
        evaluated.validPayloads
      );

      // Handle any concurrent grantNumber race detected inside the transaction
      const concurrentSet = new Set(txResult.concurrentDuplicateGrants);
      const finalRowsPreview = evaluated.rowsPreview.map((row) => {
        if (
          row.status === "VALID" &&
          row.mappedValues.grantNumber &&
          concurrentSet.has(row.mappedValues.grantNumber)
        ) {
          const dupError: BulkImportValidationErrorItem = {
            rowNumber: row.rowNumber,
            columnName: "grantNumber",
            patentAttribute: "grantNumber",
            invalidValue: row.mappedValues.grantNumber,
            reason: `Concurrent duplicate grant number "${row.mappedValues.grantNumber}" already exists in the database.`,
          };
          return {
            ...row,
            status: "DUPLICATE" as const,
            errors: [dupError],
          };
        }
        return row;
      });

      const finalValidationErrors = finalRowsPreview.flatMap((r) => r.errors);
      const finalDuplicateCount =
        evaluated.duplicateCount + concurrentSet.size;

      completeImportSession(session.id);
      consumed = true;

      return {
        uploadSessionId: session.id,
        summaryMessage: buildImportSummaryMessage({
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
          "A duplicate patent grant number prevented batch insertion. Please re-validate and retry."
        );
      }
      throw error;
    } finally {
      if (!consumed) {
        releaseImportExecutionLock(session.id);
      }
    }
  },
};
