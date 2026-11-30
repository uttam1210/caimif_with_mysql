import type { NextRequest } from "next/server";
import { journalController } from "@/server/modules/journal/journal.controller";

/**
 * POST /api/journals/bulk-import/validate
 * Validates user column mappings and all parsed Excel rows on the backend (`SecurityAdmin` only).
 */
export async function POST(request: NextRequest) {
  return journalController.validateBulkImport(request);
}
