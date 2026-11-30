import type { NextRequest } from "next/server";
import { patentsController } from "@/server/modules/patents/patents.controller";

/**
 * POST /api/patents/bulk-import/parse
 * Uploads a `.xlsx` spreadsheet to temporary disk via Multer, parses it via ExcelJS,
 * deletes the temp file cleanly, and returns columns, rows, and suggested mappings (`SecurityAdmin` only).
 */
export async function POST(request: NextRequest) {
  return patentsController.parseBulkImportExcel(request);
}
