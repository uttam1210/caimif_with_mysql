import type { NextRequest } from "next/server";
import { patentsController } from "@/server/modules/patents/patents.controller";

/**
 * POST /api/patents/bulk-import/execute
 * Executes validated Patent bulk insertion inside a Prisma transaction (`SecurityAdmin` only).
 */
export async function POST(request: NextRequest) {
  return patentsController.executeBulkImport(request);
}
