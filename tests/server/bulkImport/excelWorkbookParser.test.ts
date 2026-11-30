/** @jest-environment node */

import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import ExcelJS from "exceljs";
import {
  getImportableBookAttributeMap,
  getImportableBookAttributes,
} from "@/server/modules/book/bookBulkImport.schema";
import {
  resolveUrlCellCandidate,
  validateIntCellValue,
} from "@/server/utils/bulkImport/bulkImportValidation";
import {
  parseSpreadsheetWorkbook,
  validateMappedColumns,
} from "@/server/utils/bulkImport/excelWorkbookParser";
import { ValidationError } from "@/server/utils/errors/AppError";

describe("ExcelJS Bulk Import parser & mapping validation", () => {
  let tempDir: string;

  beforeAll(() => {
    tempDir = mkdtempSync(path.join(os.tmpdir(), "caimif-excel-tests-"));
  });

  afterAll(() => {
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("parses dynamic headers, blank rows, duplicate headers, hyperlinks, and Book suggestions", async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Books");

    // Leading empty row verifies dynamic header detection on the first non-empty row.
    sheet.addRow([]);
    sheet.addRow([
      "Title",
      "Book Author",
      "Year",
      "Web Link",
      "Publisher",
      "Publisher",
    ]);
    sheet.addRow([
      "Deep Learning Foundations",
      "Prof. R. Verma",
      2025,
      { text: "View Book", hyperlink: "https://example.org/dl-book" },
      "Springer",
      "Springer Duplicate",
    ]);
    // Intermediate empty row should be skipped while preserving original Excel row numbers.
    sheet.addRow([]);
    sheet.addRow([
      "Edge AI",
      "Dr. K. Nair",
      2026,
      "invalid-url",
      "IEEE",
      "IEEE",
    ]);

    const xlsxPath = path.join(tempDir, "books-sample.xlsx");
    await workbook.xlsx.writeFile(xlsxPath);

    const attributes = getImportableBookAttributes();
    const parsed = await parseSpreadsheetWorkbook(xlsxPath, "xlsx", attributes);

    expect(parsed.headerRowNumber).toBe(2);
    expect(parsed.totalDetectedRows).toBe(2);
    expect(parsed.skippedEmptyRows).toBe(1);
    expect(parsed.rows[0].rowNumber).toBe(3);
    expect(parsed.rows[1].rowNumber).toBe(5);

    const duplicateCols = parsed.columns.filter((c) => c.isDuplicateHeader);
    expect(duplicateCols).toHaveLength(2);

    // Duplicate columns must NOT be auto-mapped; unique headers auto-map cleanly.
    expect(parsed.suggestedMappings["col_1"]).toBe("title");
    expect(parsed.suggestedMappings["col_2"]).toBe("bookAuthor");
    expect(parsed.suggestedMappings["col_3"]).toBe("year");
    expect(parsed.suggestedMappings["col_4"]).toBe("weblink");
    expect(parsed.suggestedMappings["col_5"]).toBeUndefined();

    // Embedded Excel hyperlink target should be preserved cleanly.
    expect(resolveUrlCellCandidate(parsed.rows[0].cells["col_4"])).toBe(
      "https://example.org/dl-book"
    );

    const yearCheck = validateIntCellValue({
      rowNumber: 3,
      columnName: "Year",
      attributeName: "year",
      label: "Year",
      cell: parsed.rows[0].cells["col_3"],
      minValue: 1900,
      maxValue: 2100,
    });
    expect(yearCheck.value).toBe(2025);
    expect(yearCheck.error).toBeNull();

    const attributeMap = getImportableBookAttributeMap();
    expect(() =>
      validateMappedColumns(
        parsed.suggestedMappings,
        parsed.columns,
        attributeMap,
        "Book"
      )
    ).not.toThrow();

    // Missing mandatory Book Author mapping must fail validation.
    expect(() =>
      validateMappedColumns(
        { col_1: "title" },
        parsed.columns,
        attributeMap,
        "Book"
      )
    ).toThrow(ValidationError);

    // Mapping duplicate header column must fail validation.
    expect(() =>
      validateMappedColumns(
        { col_1: "title", col_2: "bookAuthor", col_5: "publisher" },
        parsed.columns,
        attributeMap,
        "Book"
      )
    ).toThrow(ValidationError);
  });
});
