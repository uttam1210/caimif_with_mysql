import type { AdminRole } from "@/components/admin/authenticationForm/types";
import type {
  BulkImportRowStatus,
  BulkImportStep,
  ExcelColumnInfo,
  SpreadsheetAttributeMeta,
} from "@/components/admin/dashboard/shared/bulkImport/types";

/**
 * Identifiers for tabs inside the Book Chapter dashboard view.
 */
export type BookChapterTabId = "list" | "add" | "bulk-import";

/**
 * Configuration item describing a single tab in the Book Chapter switcher.
 */
export interface BookChapterTabItem {
  id: BookChapterTabId;
  label: string;
  roles?: AdminRole[];
}

/**
 * Serialized Book Chapter entity matching `/api/book-chapters` responses.
 */
export interface BookChapterRecord {
  id: string;
  year: number | null;
  domain: string | null;
  chapterTitle: string;
  bookName: string;
  authorFromCaimif: string | null;
  otherAuthors: string | null;
  publisher: string | null;
  indexing: string | null;
  quartile: string | null;
  weblink: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Exact payload synchronized with `prisma/models/bookChapter.prisma` for creating a BookChapter record.
 * Only `chapterTitle` (Chapter Title) and `bookName` (Book Name) are required; `id` is generated server-side.
 */
export interface CreateBookChapterPayload {
  year: number | null;
  domain: string | null;
  chapterTitle: string;
  bookName: string;
  authorFromCaimif: string | null;
  otherAuthors: string | null;
  publisher: string | null;
  indexing: string | null;
  quartile: string | null;
  weblink: string | null;
}

/**
 * Payload for updating an existing BookChapter record.
 */
export type UpdateBookChapterPayload = Partial<CreateBookChapterPayload>;

/**
 * Pagination metadata returned by `/api/book-chapters`.
 */
export interface BookChapterPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Props for the BookChapterList component.
 */
export interface BookChapterListProps {
  bookChapters: BookChapterRecord[];
  pagination: BookChapterPagination;
  search: string;
  isLoading: boolean;
  loadError?: string | null;
  canManageRecords?: boolean;
  onSearchChange: (value: string) => void;
  onPageChange: (nextPage: number) => void;
  onEdit: (chapter: BookChapterRecord) => void;
  onDelete: (chapter: BookChapterRecord) => void;
}

/**
 * Props for the EditBookChapterModal component.
 */
export interface EditBookChapterModalProps {
  isOpen: boolean;
  bookChapter: BookChapterRecord | null;
  onClose: () => void;
  onSave: (
    chapterId: string,
    payload: UpdateBookChapterPayload
  ) => Promise<void> | void;
}

/**
 * Props for the AddBookChapterForm component.
 */
export interface AddBookChapterFormProps {
  onSubmitChapter?: (
    payload: CreateBookChapterPayload
  ) => Promise<BookChapterRecord>;
  onSuccess?: (createdChapter: BookChapterRecord) => void;
}

export type BookChapterBulkImportStep = BulkImportStep;

export interface BookChapterBulkImportParseResult {
  uploadSessionId: string;
  fileName: string;
  sheetName: string;
  headerRowNumber: number;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  columns: ExcelColumnInfo[];
  bookChapterAttributes: SpreadsheetAttributeMeta[];
  suggestedMappings: Record<string, string>;
  sampleRows: Array<{
    rowNumber: number;
    values: Record<string, string>;
  }>;
}

export interface BookChapterBulkImportValidationError {
  rowNumber: number;
  columnName: string;
  bookChapterAttribute: string;
  invalidValue: string;
  reason: string;
}

export interface BookChapterBulkImportRowPreview {
  rowNumber: number;
  status: BulkImportRowStatus;
  mappedValues: CreateBookChapterPayload;
  errors: BookChapterBulkImportValidationError[];
}

export interface BookChapterBulkImportValidationResult {
  uploadSessionId: string;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
  validationErrors: BookChapterBulkImportValidationError[];
  rowsPreview: BookChapterBulkImportRowPreview[];
}

export interface BookChapterBulkImportExecutionResult {
  uploadSessionId: string;
  summaryMessage: string;
  totalDetectedRows: number;
  importedCount: number;
  rejectedCount: number;
  skippedEmptyRows: number;
  duplicateCount: number;
  validationErrors: BookChapterBulkImportValidationError[];
  rejectedRows: BookChapterBulkImportRowPreview[];
}

export interface BulkImportBookChaptersProps {
  onImportComplete?: () => void;
}
