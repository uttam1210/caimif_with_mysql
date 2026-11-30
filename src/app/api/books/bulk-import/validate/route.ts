import type { NextRequest } from "next/server";
import { bookController } from "@/server/modules/book/book.controller";

/**
 * POST /api/books/bulk-import/validate
 * Validates user column mappings and all parsed Excel rows on the backend (`SecurityAdmin` only).
 */
export async function POST(request: NextRequest) {
  return bookController.validateBulkImport(request);
}
