import type { NextRequest } from "next/server";
import { bookController } from "@/server/modules/book/book.controller";

/**
 * POST /api/books/bulk-import/execute
 * Executes validated Book bulk insertion inside a Prisma transaction (`SecurityAdmin` only).
 */
export async function POST(request: NextRequest) {
  return bookController.executeBulkImport(request);
}
