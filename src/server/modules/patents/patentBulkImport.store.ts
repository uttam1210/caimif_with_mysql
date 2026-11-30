import {
  acquireBulkImportExecutionLock,
  completeBulkImportSession,
  createBulkImportSession,
  getOwnedBulkImportSession,
  releaseBulkImportExecutionLock,
  type BulkImportSession,
} from "@/server/utils/bulkImport/bulkImportSessionStore";
import type {
  ParsedExcelColumn,
  ParsedExcelRow,
} from "./patentBulkImport.parser";

export type PatentBulkImportSession = BulkImportSession;

/**
 * Registers parsed Patent workbook data under an authenticated user's isolated session ID.
 */
export function createImportSession(params: {
  userId: string;
  fileName: string;
  sheetName: string;
  headerRowNumber: number;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  columns: ParsedExcelColumn[];
  rows: ParsedExcelRow[];
}): PatentBulkImportSession {
  return createBulkImportSession({
    domain: "patent",
    ...params,
  });
}

export function getOwnedImportSession(
  sessionId: string,
  userId: string
): PatentBulkImportSession {
  return getOwnedBulkImportSession(sessionId, userId, "patent");
}

export function acquireImportExecutionLock(
  sessionId: string,
  userId: string
): PatentBulkImportSession {
  return acquireBulkImportExecutionLock(sessionId, userId, "patent");
}

export const completeImportSession = completeBulkImportSession;
export const releaseImportExecutionLock = releaseBulkImportExecutionLock;
