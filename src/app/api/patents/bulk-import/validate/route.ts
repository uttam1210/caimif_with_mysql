import type { NextRequest } from "next/server";
import { patentsController } from "@/server/modules/patents/patents.controller";

/**
 * POST /api/patents/bulk-import/validate
 * Validates user column mappings and all parsed Excel rows on the backend (`SecurityAdmin` only).
 */
export async function POST(request: NextRequest) {
  return patentsController.validateBulkImport(request);
}
