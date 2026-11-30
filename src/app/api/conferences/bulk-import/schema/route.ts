import type { NextRequest } from "next/server";
import { conferenceController } from "@/server/modules/conference/conference.controller";

/**
 * GET /api/conferences/bulk-import/schema
 * Returns authoritative Prisma `Conference` attribute metadata (`SecurityAdmin` only).
 */
export async function GET(request: NextRequest) {
  return conferenceController.getBulkImportSchema(request);
}
