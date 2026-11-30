import type { SpreadsheetFileType } from "@/server/middlewares/excelMulterUpload";
import {
  MAX_EXCEL_IMPORT_ROWS,
  parseSpreadsheetWorkbook,
  type NormalizedExcelCellValue,
  type ParsedExcelColumn,
  type ParsedExcelRow,
  type ParsedSpreadsheetWorkbookData,
} from "@/server/utils/bulkImport/excelWorkbookParser";
import {
  getImportablePatentAttributes,
  type ImportablePatentAttribute,
} from "./patentBulkImport.schema";

export { MAX_EXCEL_IMPORT_ROWS };
export type { NormalizedExcelCellValue, ParsedExcelColumn, ParsedExcelRow };

export type ParsedExcelWorkbookData =
  ParsedSpreadsheetWorkbookData<ImportablePatentAttribute>;

/**
 * Parses a Patent `.xlsx` or `.csv` workbook using the shared ExcelJS workbook parser
 * and dynamic `Patent` schema attributes.
 */
export async function parsePatentExcelWorkbook(
  tempFilePath: string,
  fileType: SpreadsheetFileType = "xlsx"
): Promise<ParsedExcelWorkbookData> {
  return parseSpreadsheetWorkbook(
    tempFilePath,
    fileType,
    getImportablePatentAttributes()
  );
}
