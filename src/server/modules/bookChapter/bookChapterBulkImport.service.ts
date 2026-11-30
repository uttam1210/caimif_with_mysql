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
  BOOK_CHAPTER_MAX_YEAR,
  BOOK_CHAPTER_MIN_YEAR,
} from "./bookChapter.constants";
import { bookChapterRepository } from "./bookChapter.repository";
import type { CreateBookChapterInput } from "./bookChapter.types";
import {
  getImportableBookChapterAttributeMap,
  getImportableBookChapterAttributes,
  type BookChapterAttributeMetadata,
  type ImportableBookChapterAttribute,
} from "./bookChapterBulkImport.schema";

export interface BookChapterBulkImportValidationErrorItem {
  rowNumber: number;
  columnName: string;
  bookChapterAttribute: ImportableBookChapterAttribute | "";
  invalidValue: string;
  reason: string;
}

export type BookChapterBulkImportRowStatus = "VALID" | "INVALID" | "DUPLICATE";

export interface BookChapterBulkImportRowPreview {
  rowNumber: number;
  status: BookChapterBulkImportRowStatus;
  mappedValues: CreateBookChapterInput;
  errors: BookChapterBulkImportValidationErrorItem[];
}

export interface BookChapterBulkImportParseResponseDto {
  uploadSessionId: string;
  fileName: string;
  sheetName: string;
  headerRowNumber: number;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  columns: ParsedExcelColumn[];
  bookChapterAttributes: BookChapterAttributeMetadata[];
  suggestedMappings: Record<string, ImportableBookChapterAttribute>;
  sampleRows: Array<{
    rowNumber: number;
    values: Record<string, string>;
  }>;
}

export interface BookChapterBulkImportValidationResponseDto {
  uploadSessionId: string;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
  validationErrors: BookChapterBulkImportValidationErrorItem[];
  rowsPreview: BookChapterBulkImportRowPreview[];
}

export interface BookChapterBulkImportExecutionResponseDto {
  uploadSessionId: string;
  summaryMessage: string;
  totalDetectedRows: number;
  importedCount: number;
  rejectedCount: number;
  skippedEmptyRows: number;
  duplicateCount: number;
  validationErrors: BookChapterBulkImportValidationErrorItem[];
  rejectedRows: BookChapterBulkImportRowPreview[];
}

export { parseBulkImportActionBody as parseBookChapterBulkImportActionBody };

/**
 * Normalizes spacing and casing to build a canonical `(year, chapterTitle, bookName)`
 * duplicate-detection signature for BookChapter records.
 */
export function buildBookChapterDuplicateKey(
  year: number | null,
  chapterTitle: string,
  bookName: string
): string {
  return `${year ?? "NULL"}::${normalizeDuplicateToken(chapterTitle)}::${normalizeDuplicateToken(bookName)}`;
}

function toBookChapterFieldError(
  err: RowFieldError
): BookChapterBulkImportValidationErrorItem {
  return {
    rowNumber: err.rowNumber,
    columnName: err.columnName,
    bookChapterAttribute: err.attributeName as ImportableBookChapterAttribute,
    invalidValue: err.invalidValue,
    reason: err.reason,
  };
}

/**
 * Validates an individual Excel row independently against all Prisma `BookChapter` schema
 * and existing `bookChapter.validation.ts` rules.
 */
function validateSingleMappedBookChapterRow(
  rowNumber: number,
  cells: Record<string, NormalizedExcelCellValue>,
  attrToColumn: Map<ImportableBookChapterAttribute, ParsedExcelColumn>,
  attributeMap: Map<
    ImportableBookChapterAttribute,
    BookChapterAttributeMetadata
  >
): {
  candidate: CreateBookChapterInput;
  errors: BookChapterBulkImportValidationErrorItem[];
} {
  const errors: BookChapterBulkImportValidationErrorItem[] = [];
  const candidate: CreateBookChapterInput = {
    year: null,
    domain: null,
    chapterTitle: "",
    bookName: "",
    authorFromCaimif: null,
    otherAuthors: null,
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
        bookChapterAttribute: attrName,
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
          bookChapterAttribute: attrName,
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
        minValue: BOOK_CHAPTER_MIN_YEAR,
        maxValue: BOOK_CHAPTER_MAX_YEAR,
      });
      if (result.error) {
        errors.push(toBookChapterFieldError(result.error));
      } else {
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
        errors.push(toBookChapterFieldError(result.error));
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
      errors.push(toBookChapterFieldError(strResult.error));
      continue;
    }

    if (strResult.value !== null) {
      if (attrName === "domain") candidate.domain = strResult.value;
      else if (attrName === "chapterTitle") {
        candidate.chapterTitle = strResult.value;
      } else if (attrName === "bookName") {
        candidate.bookName = strResult.value;
      } else if (attrName === "authorFromCaimif") {
        candidate.authorFromCaimif = strResult.value;
      } else if (attrName === "otherAuthors") {
        candidate.otherAuthors = strResult.value;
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
 * against an owned BookChapter upload session.
 */
async function evaluateBookChapterSessionImport(
  session: BulkImportSession,
  rawMappings: Record<string, string>
): Promise<{
  rowsPreview: BookChapterBulkImportRowPreview[];
  validPayloads: CreateBookChapterInput[];
  validationErrors: BookChapterBulkImportValidationErrorItem[];
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
}> {
  const attributeMap = getImportableBookChapterAttributeMap();
  const attrToColumn = validateMappedColumns(
    rawMappings,
    session.columns,
    attributeMap,
    "Book Chapter"
  );

  const preliminaryRows = session.rows.map((row) => ({
    rowNumber: row.rowNumber,
    ...validateSingleMappedBookChapterRow(
      row.rowNumber,
      row.cells,
      attrToColumn,
      attributeMap
    ),
  }));

  const chapterColumn = attrToColumn.get("chapterTitle");
  const candidateYears = Array.from(
    new Set(preliminaryRows.map((r) => r.candidate.year ?? null))
  );

  const existingRecords =
    await bookChapterRepository.findExistingSignaturesForYears(candidateYears);
  const existingDbKeys = new Set(
    existingRecords.map((rec) =>
      buildBookChapterDuplicateKey(rec.year, rec.chapterTitle, rec.bookName)
    )
  );
  const seenFileKeys = new Map<string, number>();

  const rowsPreview: BookChapterBulkImportRowPreview[] = [];
  const validPayloads: CreateBookChapterInput[] = [];
  const validationErrors: BookChapterBulkImportValidationErrorItem[] = [];

  let validCount = 0;
  let rejectedCount = 0;
  let duplicateCount = 0;

  for (const row of preliminaryRows) {
    const rowErrors = [...row.errors];
    let isDuplicate = false;

    const hasIdentityError = row.errors.some(
      (err) =>
        err.bookChapterAttribute === "year" ||
        err.bookChapterAttribute === "chapterTitle" ||
        err.bookChapterAttribute === "bookName"
    );

    if (
      !hasIdentityError &&
      row.candidate.chapterTitle &&
      row.candidate.bookName
    ) {
      const dupKey = buildBookChapterDuplicateKey(
        row.candidate.year ?? null,
        row.candidate.chapterTitle,
        row.candidate.bookName
      );

      if (existingDbKeys.has(dupKey)) {
        isDuplicate = true;
        rowErrors.push({
          rowNumber: row.rowNumber,
          columnName: chapterColumn?.header ?? "chapterTitle",
          bookChapterAttribute: "chapterTitle",
          invalidValue: row.candidate.chapterTitle,
          reason: `Duplicate book chapter record ("${row.candidate.chapterTitle}" in "${row.candidate.bookName}"${row.candidate.year ? `, ${row.candidate.year}` : ""}) already exists in the database.`,
        });
      } else if (seenFileKeys.has(dupKey)) {
        isDuplicate = true;
        const firstRow = seenFileKeys.get(dupKey);
        rowErrors.push({
          rowNumber: row.rowNumber,
          columnName: chapterColumn?.header ?? "chapterTitle",
          bookChapterAttribute: "chapterTitle",
          invalidValue: row.candidate.chapterTitle,
          reason: `Duplicate book chapter record within spreadsheet (matches row ${firstRow}).`,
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

function buildBookChapterImportSummaryMessage(counts: {
  importedCount: number;
  rejectedCount: number;
  duplicateCount: number;
}): string {
  if (counts.importedCount === 0) {
    return `No valid book chapter records were imported. ${counts.rejectedCount} record${counts.rejectedCount === 1 ? "" : "s"} rejected, and ${counts.duplicateCount} duplicate record${counts.duplicateCount === 1 ? "" : "s"} skipped.`;
  }

  return `Book Chapter import completed successfully. ${counts.importedCount} record${counts.importedCount === 1 ? "" : "s"} imported, ${counts.rejectedCount} record${counts.rejectedCount === 1 ? "" : "s"} rejected, and ${counts.duplicateCount} duplicate record${counts.duplicateCount === 1 ? "" : "s"} skipped.`;
}

/**
 * Service layer coordinating ExcelJS parsing, guaranteed temporary file cleanup,
 * Prisma-driven mapping validation, and transactional BookChapter bulk import execution.
 */
export const bookChapterBulkImportService = {
  /**
   * Returns importable BookChapter attributes derived dynamically from Prisma's `BookChapter` model.
   */
  getBookChapterImportSchema(): BookChapterAttributeMetadata[] {
    return getImportableBookChapterAttributes();
  },

  /**
   * Parses a temporary `.xlsx` or `.csv` file uploaded via Multer, extracts dynamic headers & rows,
   * creates a user-scoped import session, and unconditionally removes the temp file in `finally`.
   */
  async parseExcelUpload(
    upload: ParsedExcelUpload,
    userId: string
  ): Promise<BookChapterBulkImportParseResponseDto> {
    try {
      const attributes = getImportableBookChapterAttributes();
      const parsed = await parseSpreadsheetWorkbook(
        upload.tempFilePath,
        upload.fileType,
        attributes
      );

      const session = createBulkImportSession({
        domain: "book-chapter",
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
        bookChapterAttributes: attributes,
        suggestedMappings: parsed.suggestedMappings,
        sampleRows,
      };
    } finally {
      await cleanupTempExcelFile(upload.tempFilePath);
    }
  },

  /**
   * Pre-validates mapped BookChapter rows without inserting any records into MySQL.
   */
  async validateMappedRows(params: {
    uploadSessionId: string;
    userId: string;
    mappings: Record<string, string>;
  }): Promise<BookChapterBulkImportValidationResponseDto> {
    const session = getOwnedBulkImportSession(
      params.uploadSessionId,
      params.userId,
      "book-chapter"
    );
    const evaluated = await evaluateBookChapterSessionImport(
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
   * Executes backend validation and atomically persists all valid non-duplicate BookChapter rows,
   * preventing duplicate execution for the same upload session.
   */
  async executeBulkImport(params: {
    uploadSessionId: string;
    userId: string;
    mappings: Record<string, string>;
  }): Promise<BookChapterBulkImportExecutionResponseDto> {
    const session = acquireBulkImportExecutionLock(
      params.uploadSessionId,
      params.userId,
      "book-chapter"
    );

    let consumed = false;
    try {
      const evaluated = await evaluateBookChapterSessionImport(
        session,
        params.mappings
      );

      if (evaluated.validPayloads.length === 0) {
        completeBulkImportSession(session.id);
        consumed = true;

        return {
          uploadSessionId: session.id,
          summaryMessage: buildBookChapterImportSummaryMessage({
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

      const txResult = await bookChapterRepository.createManyTransactional(
        evaluated.validPayloads,
        buildBookChapterDuplicateKey
      );

      // Mark any rows caught concurrently inside the transaction as duplicates
      const concurrentSet = new Set(txResult.concurrentDuplicateKeys);
      const finalRowsPreview = evaluated.rowsPreview.map((row) => {
        if (row.status !== "VALID") return row;

        const key = buildBookChapterDuplicateKey(
          row.mappedValues.year ?? null,
          row.mappedValues.chapterTitle,
          row.mappedValues.bookName
        );
        if (!concurrentSet.has(key)) {
          return row;
        }

        const dupError: BookChapterBulkImportValidationErrorItem = {
          rowNumber: row.rowNumber,
          columnName: "chapterTitle",
          bookChapterAttribute: "chapterTitle",
          invalidValue: row.mappedValues.chapterTitle,
          reason: `Concurrent duplicate book chapter record ("${row.mappedValues.chapterTitle}") already exists in the database.`,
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
        summaryMessage: buildBookChapterImportSummaryMessage({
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
          "A duplicate book chapter record prevented batch insertion. Please re-validate and retry."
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
