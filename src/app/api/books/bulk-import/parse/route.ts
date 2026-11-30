import type { NextRequest } from "next/server";
import { bookController } from "@/server/modules/book/book.controller";

/**
 * POST /api/books/bulk-import/parse
 * Uploads a `.xlsx` or `.csv` spreadsheet to temporary disk via Multer, parses it via ExcelJS,
 * deletes the temp file cleanly, and returns columns, rows, and suggested mappings (`SecurityAdmin` only).
 */
export async function POST(request: NextRequest) {
  return bookController.parseBulkImportExcel(request);
}
