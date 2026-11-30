import type { NextRequest } from "next/server";
import { bookController } from "@/server/modules/book/book.controller";

/**
 * GET /api/books/bulk-import/schema
 * Returns authoritative Prisma `Book` attribute metadata (`SecurityAdmin` only).
 */
export async function GET(request: NextRequest) {
  return bookController.getBulkImportSchema(request);
}
