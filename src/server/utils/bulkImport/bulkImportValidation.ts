import { z } from "zod";
import { ValidationError } from "@/server/utils/errors/AppError";
import {
  cellToTrimmedString,
  formatCellForDisplay,
  type NormalizedExcelCellValue,
} from "./excelWorkbookParser";

export const MAX_MYSQL_TEXT_LENGTH = 65000;

export interface RowFieldError {
  rowNumber: number;
  columnName: string;
  attributeName: string;
  invalidValue: string;
  reason: string;
}

const bulkImportActionPayloadSchema = z.object({
  uploadSessionId: z
    .string()
    .trim()
    .min(1, "Upload session ID is required."),
  mappings: z.record(z.string(), z.string()),
});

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

export function normalizeDuplicateToken(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Extracts a candidate URL from a spreadsheet cell, preferring embedded Excel hyperlink targets
 * when visible anchor text is plain display text.
 */
export function resolveUrlCellCandidate(
  cell: NormalizedExcelCellValue
): string | null {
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
 * Validates an integer spreadsheet cell (e.g., publication year) against min/max bounds.
 */
export function validateIntCellValue(params: {
  rowNumber: number;
  columnName: string;
  attributeName: string;
  label: string;
  cell: NormalizedExcelCellValue;
  minValue: number;
  maxValue: number;
}): { value: number | null; error: RowFieldError | null } {
  const { rowNumber, columnName, attributeName, label, cell, minValue, maxValue } =
    params;
  let parsedNumber: number | null = null;

  if (cell.kind === "number") {
    parsedNumber = cell.value;
  } else if (cell.kind === "string" && /^-?\d+(\.\d+)?$/.test(cell.value)) {
    parsedNumber = Number(cell.value);
  } else if (cell.kind === "date") {
    return {
      value: null,
      error: {
        rowNumber,
        columnName,
        attributeName,
        invalidValue: cell.value,
        reason: `Expected numeric ${label.toLowerCase()} (${minValue}-${maxValue}), received full date value.`,
      },
    };
  } else {
    return {
      value: null,
      error: {
        rowNumber,
        columnName,
        attributeName,
        invalidValue: formatCellForDisplay(cell),
        reason: `${label} must be an integer between ${minValue} and ${maxValue}.`,
      },
    };
  }

  if (
    !Number.isInteger(parsedNumber) ||
    parsedNumber < minValue ||
    parsedNumber > maxValue
  ) {
    return {
      value: null,
      error: {
        rowNumber,
        columnName,
        attributeName,
        invalidValue: String(parsedNumber),
        reason: `${label} must be an integer between ${minValue} and ${maxValue}.`,
      },
    };
  }

  return { value: parsedNumber, error: null };
}

/**
 * Validates an optional or required `http(s)` URL spreadsheet cell.
 */
export function validateUrlCellValue(params: {
  rowNumber: number;
  columnName: string;
  attributeName: string;
  label: string;
  cell: NormalizedExcelCellValue;
  required: boolean;
}): { value: string | null; error: RowFieldError | null } {
  const { rowNumber, columnName, attributeName, label, cell, required } = params;

  if (cell.kind === "boolean") {
    return {
      value: null,
      error: {
        rowNumber,
        columnName,
        attributeName,
        invalidValue: String(cell.value),
        reason: `${attributeName} must be a valid http(s) URL.`,
      },
    };
  }

  const candidate = resolveUrlCellCandidate(cell);
  if (!candidate) {
    if (required) {
      return {
        value: null,
        error: {
          rowNumber,
          columnName,
          attributeName,
          invalidValue: "",
          reason: `Required field "${label}" cannot be empty.`,
        },
      };
    }
    return { value: null, error: null };
  }

  if (candidate.length > MAX_MYSQL_TEXT_LENGTH) {
    return {
      value: null,
      error: {
        rowNumber,
        columnName,
        attributeName,
        invalidValue: `${candidate.slice(0, 40)}...`,
        reason: `"${label}" exceeds maximum TEXT column size.`,
      },
    };
  }

  if (!isValidHttpUrl(candidate)) {
    return {
      value: null,
      error: {
        rowNumber,
        columnName,
        attributeName,
        invalidValue: candidate,
        reason: `${attributeName} must be a valid http(s) URL.`,
      },
    };
  }

  return { value: candidate, error: null };
}

/**
 * Validates a string spreadsheet cell against requiredness, max length, and TEXT column bounds.
 */
export function validateStringCellValue(params: {
  rowNumber: number;
  columnName: string;
  attributeName: string;
  label: string;
  cell: NormalizedExcelCellValue;
  required: boolean;
  maxLength?: number;
}): { value: string | null; error: RowFieldError | null } {
  const {
    rowNumber,
    columnName,
    attributeName,
    label,
    cell,
    required,
    maxLength,
  } = params;

  if (cell.kind === "boolean") {
    return {
      value: null,
      error: {
        rowNumber,
        columnName,
        attributeName,
        invalidValue: String(cell.value),
        reason: `Expected text value for "${label}", received boolean.`,
      },
    };
  }

  const strValue = cellToTrimmedString(cell);
  if (!strValue) {
    if (required) {
      return {
        value: null,
        error: {
          rowNumber,
          columnName,
          attributeName,
          invalidValue: "",
          reason: `Required field "${label}" cannot be empty.`,
        },
      };
    }
    return { value: null, error: null };
  }

  if (maxLength && strValue.length > maxLength) {
    return {
      value: null,
      error: {
        rowNumber,
        columnName,
        attributeName,
        invalidValue: `${strValue.slice(0, 40)}... (${strValue.length} chars)`,
        reason: `"${label}" exceeds maximum length of ${maxLength} characters.`,
      },
    };
  }

  if (strValue.length > MAX_MYSQL_TEXT_LENGTH) {
    return {
      value: null,
      error: {
        rowNumber,
        columnName,
        attributeName,
        invalidValue: `${strValue.slice(0, 40)}...`,
        reason: `"${label}" exceeds maximum TEXT column size.`,
      },
    };
  }

  return { value: strValue, error: null };
}
