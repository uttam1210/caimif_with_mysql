import ExcelJS from "exceljs";
import type { SpreadsheetFileType } from "@/server/middlewares/excelMulterUpload";
import { ValidationError } from "@/server/utils/errors/AppError";

export const MAX_EXCEL_IMPORT_ROWS = 2000;

export type SpreadsheetAttributeValueType = "string" | "int" | "enum" | "url";

export interface SpreadsheetAttributeMetadata<
  TAttr extends string = string,
> {
  name: TAttr;
  label: string;
  required: boolean;
  nullable: boolean;
  unique: boolean;
  type: SpreadsheetAttributeValueType;
  maxLength?: number;
  enumValues?: readonly string[];
  minValue?: number;
  maxValue?: number;
  aliases: readonly string[];
}

export type NormalizedExcelCellValue =
  | { kind: "empty"; value: null }
  | { kind: "string"; value: string; hyperlink?: string }
  | { kind: "number"; value: number }
  | { kind: "date"; value: string }
  | { kind: "boolean"; value: boolean }
  | { kind: "error"; value: string; reason: string };

export interface ParsedExcelColumn {
  key: string;
  columnNumber: number;
  header: string;
  isDuplicateHeader: boolean;
  occurrence: number;
}

export interface ParsedExcelRow {
  rowNumber: number;
  cells: Record<string, NormalizedExcelCellValue>;
}

export interface ParsedSpreadsheetWorkbookData<
  TAttr extends string = string,
> {
  sheetName: string;
  headerRowNumber: number;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  columns: ParsedExcelColumn[];
  rows: ParsedExcelRow[];
  suggestedMappings: Record<string, TAttr>;
}

/**
 * Unwraps ExcelJS rich cell values into typed primitives while flagging formula/cell errors explicitly.
 * Preserves hyperlink targets on Excel hyperlink cells so URL fields can validate the underlying link.
 */
export function normalizeExcelCellValue(
  rawValue: ExcelJS.CellValue
): NormalizedExcelCellValue {
  if (rawValue === null || rawValue === undefined) {
    return { kind: "empty", value: null };
  }

  if (typeof rawValue === "string") {
    // Strip UTF-8 BOM if present in CSV/Excel text exports
    const trimmed = rawValue.replace(/^\uFEFF/, "").trim();
    return trimmed.length === 0
      ? { kind: "empty", value: null }
      : { kind: "string", value: trimmed };
  }

  if (typeof rawValue === "number") {
    if (!Number.isFinite(rawValue)) {
      return {
        kind: "error",
        value: String(rawValue),
        reason: "Cell contains a non-finite numeric value.",
      };
    }
    return { kind: "number", value: rawValue };
  }

  if (typeof rawValue === "boolean") {
    return { kind: "boolean", value: rawValue };
  }

  if (rawValue instanceof Date) {
    if (Number.isNaN(rawValue.getTime())) {
      return {
        kind: "error",
        value: "Invalid Date",
        reason: "Cell contains an invalid Excel date value.",
      };
    }
    return { kind: "date", value: rawValue.toISOString() };
  }

  if (typeof rawValue === "object") {
    // Error cells (`{ error: '#DIV/0!' }`)
    if ("error" in rawValue) {
      const errorLabel = String((rawValue as { error: unknown }).error ?? "#ERROR");
      return {
        kind: "error",
        value: errorLabel,
        reason: `Excel formula or cell error (${errorLabel}).`,
      };
    }

    // RichText (`{ richText: [{ text: '...' }] }`)
    if ("richText" in rawValue && Array.isArray(rawValue.richText)) {
      const combined = rawValue.richText
        .map((segment) => segment.text ?? "")
        .join("")
        .trim();
      return combined.length === 0
        ? { kind: "empty", value: null }
        : { kind: "string", value: combined };
    }

    // Hyperlink (`{ text: '...', hyperlink: '...' }`)
    if ("text" in rawValue) {
      const cellObj = rawValue as { text: unknown; hyperlink?: unknown };
      const linkText = String(cellObj.text ?? "").trim();
      const hyperlink =
        typeof cellObj.hyperlink === "string" ? cellObj.hyperlink.trim() : "";

      if (linkText.length === 0 && hyperlink.length === 0) {
        return { kind: "empty", value: null };
      }

      return {
        kind: "string",
        value: linkText || hyperlink,
        ...(hyperlink ? { hyperlink } : {}),
      };
    }

    // Formula (`{ formula: '...', result?: ... }`)
    if ("formula" in rawValue || "sharedFormula" in rawValue) {
      const formulaCell = rawValue as ExcelJS.CellFormulaValue;
      if (formulaCell.result === undefined) {
        return { kind: "empty", value: null };
      }
      return normalizeExcelCellValue(formulaCell.result as ExcelJS.CellValue);
    }

    return {
      kind: "error",
      value: String(rawValue),
      reason: "Unsupported structured Excel cell value.",
    };
  }

  return {
    kind: "error",
    value: String(rawValue),
    reason: "Unsupported Excel cell value.",
  };
}

export function formatCellForDisplay(cell: NormalizedExcelCellValue): string {
  if (cell.kind === "empty") return "";
  return String(cell.value);
}

export function cellToTrimmedString(cell: NormalizedExcelCellValue): string | null {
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

function cellToHeaderString(normalized: NormalizedExcelCellValue): string {
  if (normalized.kind === "empty") return "";
  return String(normalized.value).trim();
}

function normalizeMatchToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Generates deterministic 1-to-1 column mapping suggestions based on Prisma attributes
 * and case-insensitive header/alias matching.
 */
export function buildSuggestedMappings<TAttr extends string>(
  columns: ParsedExcelColumn[],
  attributes: readonly SpreadsheetAttributeMetadata<TAttr>[]
): Record<string, TAttr> {
  const aliasLookup = new Map<string, TAttr>();

  for (const attr of attributes) {
    aliasLookup.set(normalizeMatchToken(attr.name), attr.name);
    for (const alias of attr.aliases) {
      aliasLookup.set(normalizeMatchToken(alias), attr.name);
    }
  }

  const assignedAttributes = new Set<TAttr>();
  const suggestedMappings: Record<string, TAttr> = {};

  for (const col of columns) {
    // Skip duplicate Excel headers for automatic mapping to force conscious review
    if (col.isDuplicateHeader) {
      continue;
    }

    const token = normalizeMatchToken(col.header);
    const matchedAttribute = aliasLookup.get(token);
    if (matchedAttribute && !assignedAttributes.has(matchedAttribute)) {
      suggestedMappings[col.key] = matchedAttribute;
      assignedAttributes.add(matchedAttribute);
    }
  }

  return suggestedMappings;
}

/**
 * Validates and normalizes client-submitted Excel column -> model attribute mappings on the server.
 * Prevents ambiguous duplicate headers, duplicate target attributes, unknown keys, and missing mandatory fields.
 */
export function validateMappedColumns<
  TAttr extends string,
  TMeta extends SpreadsheetAttributeMetadata<TAttr>,
>(
  rawMappings: Record<string, string>,
  columns: ParsedExcelColumn[],
  attributeMap: Map<TAttr, TMeta>,
  entityLabel: string
): Map<TAttr, ParsedExcelColumn> {
  const columnMap = new Map(columns.map((col) => [col.key, col]));
  const attrToColumn = new Map<TAttr, ParsedExcelColumn>();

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

    const attrMeta = attributeMap.get(trimmedAttr as TAttr);
    if (!attrMeta) {
      throw new ValidationError(
        `Invalid ${entityLabel} attribute "${trimmedAttr}" in column mapping.`
      );
    }

    if (attrToColumn.has(attrMeta.name)) {
      throw new ValidationError(
        `Multiple Excel columns cannot map to the same ${entityLabel} attribute "${attrMeta.label}".`
      );
    }

    attrToColumn.set(attrMeta.name, excelColumn);
  }

  // Verify every mandatory Prisma attribute is mapped
  for (const attr of attributeMap.values()) {
    if (attr.required && !attrToColumn.has(attr.name)) {
      throw new ValidationError(
        `Mandatory ${entityLabel} attribute "${attr.label}" must be mapped before proceeding.`
      );
    }
  }

  return attrToColumn;
}

/**
 * Reads an `.xlsx` or `.csv` file from disk using ExcelJS, locates the first non-empty row
 * as dynamic headers, normalizes cell values across all subsequent rows, detects empty rows &
 * duplicate headers, and suggests case-insensitive attribute mappings from the supplied schema.
 */
export async function parseSpreadsheetWorkbook<TAttr extends string>(
  tempFilePath: string,
  fileType: SpreadsheetFileType,
  attributes: readonly SpreadsheetAttributeMetadata<TAttr>[]
): Promise<ParsedSpreadsheetWorkbookData<TAttr>> {
  const workbook = new ExcelJS.Workbook();

  try {
    if (fileType === "csv") {
      await workbook.csv.readFile(tempFilePath);
    } else {
      await workbook.xlsx.readFile(tempFilePath);
    }
  } catch {
    throw new ValidationError(
      fileType === "csv"
        ? "Unable to read the uploaded .csv file. Ensure it uses valid UTF-8 comma-separated formatting."
        : "Unable to read the uploaded .xlsx workbook. Ensure the file is a valid, unencrypted Excel (.xlsx) spreadsheet."
    );
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new ValidationError(
      "The uploaded spreadsheet contains no readable data sheet."
    );
  }

  let headerRowNumber: number | null = null;
  let maxUsedColumn = 0;

  // Step 1: Locate the first non-empty row as the dynamic header row
  for (let rowIdx = 1; rowIdx <= worksheet.rowCount; rowIdx++) {
    const row = worksheet.getRow(rowIdx);
    const colUpper = Math.max(row.cellCount, worksheet.columnCount);
    let hasNonEmptyCell = false;

    for (let colIdx = 1; colIdx <= colUpper; colIdx++) {
      const normalized = normalizeExcelCellValue(row.getCell(colIdx).value);
      if (normalized.kind !== "empty") {
        hasNonEmptyCell = true;
        maxUsedColumn = Math.max(maxUsedColumn, colIdx);
      }
    }

    if (hasNonEmptyCell) {
      headerRowNumber = rowIdx;
      break;
    }
  }

  if (headerRowNumber === null) {
    throw new ValidationError("The selected worksheet is completely empty.");
  }

  // Step 2: Extract dynamic column headers while preserving exact Excel text & flagging duplicates
  const headerRow = worksheet.getRow(headerRowNumber);
  const scanColUpper = Math.max(
    headerRow.cellCount,
    worksheet.columnCount,
    maxUsedColumn
  );

  const headerCounts = new Map<string, number>();
  const columns: ParsedExcelColumn[] = [];

  for (let colIdx = 1; colIdx <= scanColUpper; colIdx++) {
    const normalized = normalizeExcelCellValue(headerRow.getCell(colIdx).value);
    if (normalized.kind === "empty") {
      continue;
    }
    if (normalized.kind === "error") {
      throw new ValidationError(
        `Header column ${colIdx} contains an invalid Excel value (${normalized.value}).`
      );
    }

    const headerText = cellToHeaderString(normalized);
    const canonicalHeader = headerText.toLowerCase();
    const occurrence = (headerCounts.get(canonicalHeader) ?? 0) + 1;
    headerCounts.set(canonicalHeader, occurrence);

    columns.push({
      key: `col_${colIdx}`,
      columnNumber: colIdx,
      header: headerText,
      isDuplicateHeader: occurrence > 1,
      occurrence,
    });
  }

  // Retroactively flag the first occurrence when duplicates exist so both columns show duplicate warnings
  const duplicateCanonicalNames = new Set(
    Array.from(headerCounts.entries())
      .filter(([, count]) => count > 1)
      .map(([name]) => name)
  );
  for (const col of columns) {
    if (duplicateCanonicalNames.has(col.header.toLowerCase())) {
      col.isDuplicateHeader = true;
    }
  }

  if (columns.length === 0) {
    throw new ValidationError(
      "No valid column headers were found in the header row."
    );
  }

  // Step 3: Parse all subsequent data rows, tracking skipped blank rows & capping row volume
  const rows: ParsedExcelRow[] = [];
  let totalDetectedRows = 0;
  let skippedEmptyRows = 0;

  for (let rowIdx = headerRowNumber + 1; rowIdx <= worksheet.rowCount; rowIdx++) {
    const row = worksheet.getRow(rowIdx);
    const cells: Record<string, NormalizedExcelCellValue> = {};
    let isRowEmpty = true;

    for (const col of columns) {
      const cellValue = normalizeExcelCellValue(row.getCell(col.columnNumber).value);
      cells[col.key] = cellValue;
      if (cellValue.kind !== "empty") {
        isRowEmpty = false;
      }
    }

    if (isRowEmpty) {
      skippedEmptyRows += 1;
      continue;
    }

    totalDetectedRows += 1;
    if (totalDetectedRows > MAX_EXCEL_IMPORT_ROWS) {
      throw new ValidationError(
        `Workbook exceeds the maximum allowed limit of ${MAX_EXCEL_IMPORT_ROWS} non-empty rows per import.`
      );
    }

    rows.push({
      rowNumber: rowIdx,
      cells,
    });
  }

  if (rows.length === 0) {
    throw new ValidationError(
      "No data rows were found below the Excel header row."
    );
  }

  return {
    sheetName: worksheet.name || "Sheet1",
    headerRowNumber,
    totalDetectedRows,
    skippedEmptyRows,
    columns,
    rows,
    suggestedMappings: buildSuggestedMappings(columns, attributes),
  };
}
