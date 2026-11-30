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
import { BOOK_MAX_YEAR, BOOK_MIN_YEAR } from "./book.constants";
import { bookRepository } from "./book.repository";
import type { CreateBookInput } from "./book.types";
import {
  getImportableBookAttributeMap,
  getImportableBookAttributes,
  type BookAttributeMetadata,
  type ImportableBookAttribute,
} from "./bookBulkImport.schema";

export interface BookBulkImportValidationErrorItem {
  rowNumber: number;
  columnName: string;
  bookAttribute: ImportableBookAttribute | "";
  invalidValue: string;
  reason: string;
}

export type BookBulkImportRowStatus = "VALID" | "INVALID" | "DUPLICATE";

export interface BookBulkImportRowPreview {
  rowNumber: number;
  status: BookBulkImportRowStatus;
  mappedValues: CreateBookInput;
  errors: BookBulkImportValidationErrorItem[];
}

export interface BookBulkImportParseResponseDto {
  uploadSessionId: string;
  fileName: string;
  sheetName: string;
  headerRowNumber: number;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  columns: ParsedExcelColumn[];
  bookAttributes: BookAttributeMetadata[];
  suggestedMappings: Record<string, ImportableBookAttribute>;
  sampleRows: Array<{
    rowNumber: number;
    values: Record<string, string>;
  }>;
}

export interface BookBulkImportValidationResponseDto {
  uploadSessionId: string;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
  validationErrors: BookBulkImportValidationErrorItem[];
  rowsPreview: BookBulkImportRowPreview[];
}

export interface BookBulkImportExecutionResponseDto {
  uploadSessionId: string;
  summaryMessage: string;
  totalDetectedRows: number;
  importedCount: number;
  rejectedCount: number;
  skippedEmptyRows: number;
  duplicateCount: number;
  validationErrors: BookBulkImportValidationErrorItem[];
  rejectedRows: BookBulkImportRowPreview[];
}

export { parseBulkImportActionBody as parseBookBulkImportActionBody };

/**
 * Normalizes spacing and casing to build a canonical `(year, title, bookAuthor)`
 * duplicate-detection signature for Book records.
 */
export function buildBookDuplicateKey(
  year: number | null,
  title: string,
  bookAuthor: string
): string {
  return `${year ?? "NULL"}::${normalizeDuplicateToken(title)}::${normalizeDuplicateToken(bookAuthor)}`;
}

function toBookFieldError(
  err: RowFieldError
): BookBulkImportValidationErrorItem {
  return {
    rowNumber: err.rowNumber,
    columnName: err.columnName,
    bookAttribute: err.attributeName as ImportableBookAttribute,
    invalidValue: err.invalidValue,
    reason: err.reason,
  };
}

/**
 * Validates an individual Excel row independently against all Prisma `Book` schema
 * and existing `book.validation.ts` rules.
 */
function validateSingleMappedBookRow(
  rowNumber: number,
  cells: Record<string, NormalizedExcelCellValue>,
  attrToColumn: Map<ImportableBookAttribute, ParsedExcelColumn>,
  attributeMap: Map<ImportableBookAttribute, BookAttributeMetadata>
): {
  candidate: CreateBookInput;
  errors: BookBulkImportValidationErrorItem[];
} {
  const errors: BookBulkImportValidationErrorItem[] = [];
  const candidate: CreateBookInput = {
    year: null,
    domain: null,
    title: "",
    bookAuthor: "",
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
        bookAttribute: attrName,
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
          bookAttribute: attrName,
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
        minValue: BOOK_MIN_YEAR,
        maxValue: BOOK_MAX_YEAR,
      });
      if (result.error) {
        errors.push(toBookFieldError(result.error));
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
        errors.push(toBookFieldError(result.error));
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
      errors.push(toBookFieldError(strResult.error));
      continue;
    }

    if (strResult.value !== null) {
      if (attrName === "domain") candidate.domain = strResult.value;
      else if (attrName === "title") candidate.title = strResult.value;
      else if (attrName === "bookAuthor") candidate.bookAuthor = strResult.value;
      else if (attrName === "authorFromCaimif") {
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
 * against an owned Book upload session.
 */
async function evaluateBookSessionImport(
  session: BulkImportSession,
  rawMappings: Record<string, string>
): Promise<{
  rowsPreview: BookBulkImportRowPreview[];
  validPayloads: CreateBookInput[];
  validationErrors: BookBulkImportValidationErrorItem[];
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
}> {
  const attributeMap = getImportableBookAttributeMap();
  const attrToColumn = validateMappedColumns(
    rawMappings,
    session.columns,
    attributeMap,
    "Book"
  );

  const preliminaryRows = session.rows.map((row) => ({
    rowNumber: row.rowNumber,
    ...validateSingleMappedBookRow(
      row.rowNumber,
      row.cells,
      attrToColumn,
      attributeMap
    ),
  }));

  const titleColumn = attrToColumn.get("title");
  const candidateYears = Array.from(
    new Set(preliminaryRows.map((r) => r.candidate.year ?? null))
  );

  const existingRecords =
    await bookRepository.findExistingSignaturesForYears(candidateYears);
  const existingDbKeys = new Set(
    existingRecords.map((rec) =>
      buildBookDuplicateKey(rec.year, rec.title, rec.bookAuthor)
    )
  );
  const seenFileKeys = new Map<string, number>();

  const rowsPreview: BookBulkImportRowPreview[] = [];
  const validPayloads: CreateBookInput[] = [];
  const validationErrors: BookBulkImportValidationErrorItem[] = [];

  let validCount = 0;
  let rejectedCount = 0;
  let duplicateCount = 0;

  for (const row of preliminaryRows) {
    const rowErrors = [...row.errors];
    let isDuplicate = false;

    const hasIdentityError = row.errors.some(
      (err) =>
        err.bookAttribute === "year" ||
        err.bookAttribute === "title" ||
        err.bookAttribute === "bookAuthor"
    );

    if (
      !hasIdentityError &&
      row.candidate.title &&
      row.candidate.bookAuthor
    ) {
      const dupKey = buildBookDuplicateKey(
        row.candidate.year ?? null,
        row.candidate.title,
        row.candidate.bookAuthor
      );

      if (existingDbKeys.has(dupKey)) {
        isDuplicate = true;
        rowErrors.push({
          rowNumber: row.rowNumber,
          columnName: titleColumn?.header ?? "title",
          bookAttribute: "title",
          invalidValue: row.candidate.title,
          reason: `Duplicate book record ("${row.candidate.title}" by ${row.candidate.bookAuthor}${row.candidate.year ? `, ${row.candidate.year}` : ""}) already exists in the database.`,
        });
      } else if (seenFileKeys.has(dupKey)) {
        isDuplicate = true;
        const firstRow = seenFileKeys.get(dupKey);
        rowErrors.push({
          rowNumber: row.rowNumber,
          columnName: titleColumn?.header ?? "title",
          bookAttribute: "title",
          invalidValue: row.candidate.title,
          reason: `Duplicate book record within spreadsheet (matches row ${firstRow}).`,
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

function buildBookImportSummaryMessage(counts: {
  importedCount: number;
  rejectedCount: number;
  duplicateCount: number;
}): string {
  if (counts.importedCount === 0) {
    return `No valid book records were imported. ${counts.rejectedCount} record${counts.rejectedCount === 1 ? "" : "s"} rejected, and ${counts.duplicateCount} duplicate record${counts.duplicateCount === 1 ? "" : "s"} skipped.`;
  }

  return `Book import completed successfully. ${counts.importedCount} record${counts.importedCount === 1 ? "" : "s"} imported, ${counts.rejectedCount} record${counts.rejectedCount === 1 ? "" : "s"} rejected, and ${counts.duplicateCount} duplicate record${counts.duplicateCount === 1 ? "" : "s"} skipped.`;
}

/**
 * Service layer coordinating ExcelJS parsing, guaranteed temporary file cleanup,
 * Prisma-driven mapping validation, and transactional Book bulk import execution.
 */
export const bookBulkImportService = {
  /**
   * Returns importable Book attributes derived dynamically from Prisma's `Book` model.
   */
  getBookImportSchema(): BookAttributeMetadata[] {
    return getImportableBookAttributes();
  },

  /**
   * Parses a temporary `.xlsx` or `.csv` file uploaded via Multer, extracts dynamic headers & rows,
   * creates a user-scoped import session, and unconditionally removes the temp file in `finally`.
   */
  async parseExcelUpload(
    upload: ParsedExcelUpload,
    userId: string
  ): Promise<BookBulkImportParseResponseDto> {
    try {
      const attributes = getImportableBookAttributes();
      const parsed = await parseSpreadsheetWorkbook(
        upload.tempFilePath,
        upload.fileType,
        attributes
      );

      const session = createBulkImportSession({
        domain: "book",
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
        bookAttributes: attributes,
        suggestedMappings: parsed.suggestedMappings,
        sampleRows,
      };
    } finally {
      await cleanupTempExcelFile(upload.tempFilePath);
    }
  },

  /**
   * Pre-validates mapped Book rows without inserting any records into MySQL.
   */
  async validateMappedRows(params: {
    uploadSessionId: string;
    userId: string;
    mappings: Record<string, string>;
  }): Promise<BookBulkImportValidationResponseDto> {
    const session = getOwnedBulkImportSession(
      params.uploadSessionId,
      params.userId,
      "book"
    );
    const evaluated = await evaluateBookSessionImport(session, params.mappings);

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
   * Executes backend validation and atomically persists all valid non-duplicate Book rows,
   * preventing duplicate execution for the same upload session.
   */
  async executeBulkImport(params: {
    uploadSessionId: string;
    userId: string;
    mappings: Record<string, string>;
  }): Promise<BookBulkImportExecutionResponseDto> {
    const session = acquireBulkImportExecutionLock(
      params.uploadSessionId,
      params.userId,
      "book"
    );

    let consumed = false;
    try {
      const evaluated = await evaluateBookSessionImport(session, params.mappings);

      if (evaluated.validPayloads.length === 0) {
        completeBulkImportSession(session.id);
        consumed = true;

        return {
          uploadSessionId: session.id,
          summaryMessage: buildBookImportSummaryMessage({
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

      const txResult = await bookRepository.createManyTransactional(
        evaluated.validPayloads,
        buildBookDuplicateKey
      );

      // Mark any rows caught concurrently inside the transaction as duplicates
      const concurrentSet = new Set(txResult.concurrentDuplicateKeys);
      const finalRowsPreview = evaluated.rowsPreview.map((row) => {
        if (row.status !== "VALID") return row;

        const key = buildBookDuplicateKey(
          row.mappedValues.year ?? null,
          row.mappedValues.title,
          row.mappedValues.bookAuthor
        );
        if (!concurrentSet.has(key)) {
          return row;
        }

        const dupError: BookBulkImportValidationErrorItem = {
          rowNumber: row.rowNumber,
          columnName: "title",
          bookAttribute: "title",
          invalidValue: row.mappedValues.title,
          reason: `Concurrent duplicate book record ("${row.mappedValues.title}" by ${row.mappedValues.bookAuthor}) already exists in the database.`,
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
        summaryMessage: buildBookImportSummaryMessage({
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
          "A duplicate book record prevented batch insertion. Please re-validate and retry."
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
