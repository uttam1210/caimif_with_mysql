/**
 * Sequential workflow steps for bulk spreadsheet import tabs.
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

export interface SpreadsheetAttributeMeta {
  name: string;
  label: string;
  required: boolean;
  nullable: boolean;
  unique: boolean;
  type: "string" | "int" | "enum" | "url";
  maxLength?: number;
  enumValues?: readonly string[];
  minValue?: number;
  maxValue?: number;
  aliases: readonly string[];
}

export type BulkImportRowStatus = "VALID" | "INVALID" | "DUPLICATE";

export interface BulkImportErrorDisplayItem {
  rowNumber: number;
  columnName: string;
  attributeName: string;
  invalidValue: string;
  reason: string;
}

export interface BulkImportPreviewColumn {
  key: string;
  label: string;
  mono?: boolean;
}

export interface BulkImportPreviewRowDisplay {
  rowNumber: number;
  status: BulkImportRowStatus;
  values: Record<string, string | number | null | undefined>;
  errorsCount: number;
}
