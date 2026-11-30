import type { NextRequest } from "next/server";
import { journalController } from "@/server/modules/journal/journal.controller";

/**
 * POST /api/journals/bulk-import/execute
 * Executes validated Journal bulk insertion inside a Prisma transaction (`SecurityAdmin` only).
 */
export async function POST(request: NextRequest) {
  return journalController.executeBulkImport(request);
}
