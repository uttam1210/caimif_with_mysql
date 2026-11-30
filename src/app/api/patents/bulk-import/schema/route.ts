import type { NextRequest } from "next/server";
import { patentsController } from "@/server/modules/patents/patents.controller";

/**
 * GET /api/patents/bulk-import/schema
 * Returns authoritative Prisma `Patent` attribute metadata (`SecurityAdmin` only).
 */
export async function GET(request: NextRequest) {
  return patentsController.getBulkImportSchema(request);
}
