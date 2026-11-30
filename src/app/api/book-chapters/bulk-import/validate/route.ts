import type { NextRequest } from "next/server";
import { bookChapterController } from "@/server/modules/bookChapter/bookChapter.controller";

/**
 * POST /api/book-chapters/bulk-import/validate
 * Validates user column mappings and all parsed Excel rows on the backend (`SecurityAdmin` only).
 */
export async function POST(request: NextRequest) {
  return bookChapterController.validateBulkImport(request);
}
