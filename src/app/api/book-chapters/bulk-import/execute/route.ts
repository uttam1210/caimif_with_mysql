import type { NextRequest } from "next/server";
import { bookChapterController } from "@/server/modules/bookChapter/bookChapter.controller";

/**
 * POST /api/book-chapters/bulk-import/execute
 * Executes validated BookChapter bulk insertion inside a Prisma transaction (`SecurityAdmin` only).
 */
export async function POST(request: NextRequest) {
  return bookChapterController.executeBulkImport(request);
}
