import type { NextRequest } from "next/server";
import { conferenceController } from "@/server/modules/conference/conference.controller";

/**
 * POST /api/conferences/bulk-import/validate
 * Validates user column mappings and all parsed Excel rows on the backend (`SecurityAdmin` only).
 */
export async function POST(request: NextRequest) {
  return conferenceController.validateBulkImport(request);
}
