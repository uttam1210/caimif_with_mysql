import type { NextRequest } from "next/server";
import { journalController } from "@/server/modules/journal/journal.controller";

/**
 * GET /api/journals/bulk-import/schema
 * Returns authoritative Prisma `Journal` attribute metadata (`SecurityAdmin` only).
 */
export async function GET(request: NextRequest) {
  return journalController.getBulkImportSchema(request);
}
