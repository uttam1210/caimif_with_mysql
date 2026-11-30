import type { NextRequest } from "next/server";
import { conferenceController } from "@/server/modules/conference/conference.controller";

/**
 * POST /api/conferences/bulk-import/execute
 * Executes validated Conference bulk insertion inside a Prisma transaction (`SecurityAdmin` only).
 */
export async function POST(request: NextRequest) {
  return conferenceController.executeBulkImport(request);
}
