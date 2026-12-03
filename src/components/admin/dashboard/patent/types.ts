import type { AdminRole } from "@/components/admin/authenticationForm/types";

/**
 * Identifiers for tabs inside the Patent dashboard view.
 */
export type PatentTabId = "list" | "add" | "bulk-import";

/**
 * Configuration item describing a single tab in the Patent switcher.
 */
export interface PatentTabItem {
  id: PatentTabId;
  label: string;
  roles?: AdminRole[];
}

/**
 * Allowed patent statuses matching `PatentStatus` in `prisma/models/patents.prisma`.
 */
export type PatentStatus = "PUBLISHED" | "GRANTED";

/**
 * Serialized Patent entity matching `/api/patents` responses.
 */
export interface PatentRecord {
  id: string;
  year: number | null;
  domain: string | null;
  title: string;
  status: PatentStatus | null;
  nameOfInventors: string | null;
  patentAgency: string | null;
  country: string | null;
  grantNumber: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Exact payload synchronized with `prisma/models/patents.prisma` for creating a Patent record
 * from the Add Patent form (`title` is the only required field; `id` is generated server-side).
 */
export interface CreatePatentPayload {
  domain: string | null;
  title: string;
  status: PatentStatus | null;
  nameOfInventors: string | null;
  patentAgency: string | null;
  country: string | null;
  grantNumber: string | null;
}

/**
 * Payload for updating an existing Patent record.
 */
export type UpdatePatentPayload = Partial<CreatePatentPayload>;

/**
 * Pagination metadata returned by `/api/patents`.
 */
export interface PatentPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Props for the PatentList component.
 */
export interface PatentListProps {
  patents: PatentRecord[];
  pagination: PatentPagination;
  search: string;
  isLoading: boolean;
  loadError?: string | null;
  canManageRecords?: boolean;
  onSearchChange: (value: string) => void;
  onPageChange: (nextPage: number) => void;
  onEdit: (patent: PatentRecord) => void;
  onDelete: (patent: PatentRecord) => void;
}

/**
 * Props for the EditPatentModal component.
 */
export interface EditPatentModalProps {
  isOpen: boolean;
  patent: PatentRecord | null;
  onClose: () => void;
  onSave: (
    patentId: string,
    payload: UpdatePatentPayload
  ) => Promise<void> | void;
}

/**
 * Props for the AddPatentForm component.
 */
export interface AddPatentFormProps {
  onSubmitPatent?: (payload: CreatePatentPayload) => Promise<PatentRecord>;
  onSuccess?: (createdPatent: PatentRecord) => void;
}

/**
 * Bulk Import step identifiers inside `BulkImportPatents`.
 */
export type BulkImportStep =
  | "upload"
  | "mapping"
  | "preview"
  | "importing"
  | "results";

export interface ExcelColumnInfo {
  key: string;
  columnNumber: number;
  header: string;
  isDuplicateHeader: boolean;
  occurrence: number;
}

export interface PatentAttributeMeta {
  name: string;
  label: string;
  required: boolean;
  nullable: boolean;
  unique: boolean;
  type: "string" | "int" | "enum";
  maxLength?: number;
  enumValues?: readonly string[];
  minValue?: number;
  maxValue?: number;
  aliases: readonly string[];
}

export interface BulkImportParseResult {
  uploadSessionId: string;
  fileName: string;
  sheetName: string;
  headerRowNumber: number;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  columns: ExcelColumnInfo[];
  patentAttributes: PatentAttributeMeta[];
  suggestedMappings: Record<string, string>;
  sampleRows: Array<{
    rowNumber: number;
    values: Record<string, string>;
  }>;
}

export interface BulkImportValidationError {
  rowNumber: number;
  columnName: string;
  patentAttribute: string;
  invalidValue: string;
  reason: string;
}

export type BulkImportRowStatus = "VALID" | "INVALID" | "DUPLICATE";

export interface BulkImportMappedPatentValues extends CreatePatentPayload {
  year?: number | null;
}

export interface BulkImportRowPreview {
  rowNumber: number;
  status: BulkImportRowStatus;
  mappedValues: BulkImportMappedPatentValues;
  errors: BulkImportValidationError[];
}

export interface BulkImportValidationResult {
  uploadSessionId: string;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
  validationErrors: BulkImportValidationError[];
  rowsPreview: BulkImportRowPreview[];
}

export interface BulkImportExecutionResult {
  uploadSessionId: string;
  summaryMessage: string;
  totalDetectedRows: number;
  importedCount: number;
  rejectedCount: number;
  skippedEmptyRows: number;
  duplicateCount: number;
  validationErrors: BulkImportValidationError[];
  rejectedRows: BulkImportRowPreview[];
}

export interface BulkImportPatentsProps {
  onImportComplete?: () => void;
}
