import type { NextRequest } from "next/server";
import { bookChapterController } from "@/server/modules/bookChapter/bookChapter.controller";

/**
 * GET /api/book-chapters/bulk-import/schema
 * Returns authoritative Prisma `BookChapter` attribute metadata (`SecurityAdmin` only).
 */
export async function GET(request: NextRequest) {
  return bookChapterController.getBulkImportSchema(request);
}
