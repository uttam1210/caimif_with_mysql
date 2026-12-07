import { randomUUID } from "crypto";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/server/utils/errors/AppError";
import type {
  ParsedExcelColumn,
  ParsedExcelRow,
} from "./excelWorkbookParser";

const IMPORT_SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_ACTIVE_IMPORT_SESSIONS = 20;
const MAX_IMPORT_SESSION_BYTES = 2 * 1024 * 1024;
const MAX_RETAINED_IMPORT_BYTES = 10 * 1024 * 1024;

export type BulkImportDomain =
  | "patent"
  | "journal"
  | "conference"
  | "book"
  | "book-chapter";

export interface BulkImportSession {
  id: string;
  domain: BulkImportDomain;
  userId: string;
  fileName: string;
  sheetName: string;
  headerRowNumber: number;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  columns: ParsedExcelColumn[];
  rows: ParsedExcelRow[];
  createdAt: number;
  expiresAt: number;
  inFlight: boolean;
  consumed: boolean;
  estimatedSizeBytes: number;
}

const globalForBulkImport = globalThis as unknown as {
  caimifBulkImportSessions?: Map<string, BulkImportSession>;
  caimifBulkImportExpiryTimer?: ReturnType<typeof setTimeout>;
};

function getSessionMap(): Map<string, BulkImportSession> {
  if (!globalForBulkImport.caimifBulkImportSessions) {
    globalForBulkImport.caimifBulkImportSessions = new Map();
  }
  return globalForBulkImport.caimifBulkImportSessions;
}

function purgeExpiredSessions(): void {
  const map = getSessionMap();
  const now = Date.now();
  for (const [key, session] of map.entries()) {
    if (session.expiresAt <= now) {
      map.delete(key);
    }
  }
}

function estimateSessionSizeBytes(
  columns: ParsedExcelColumn[],
  rows: ParsedExcelRow[]
): number {
  // The parsed cell objects are the retained payload. JSON byte length gives a
  // conservative, deterministic admission limit without retaining another copy.
  return Buffer.byteLength(JSON.stringify({ columns, rows }), "utf8");
}

function getRetainedSessionBytes(map: Map<string, BulkImportSession>): number {
  return Array.from(map.values()).reduce(
    (total, session) => total + session.estimatedSizeBytes,
    0
  );
}

function evictCompletedSessionForCapacity(
  map: Map<string, BulkImportSession>
): boolean {
  const evictable = Array.from(map.values())
    .filter((session) => !session.inFlight)
    .sort((a, b) => a.createdAt - b.createdAt)[0];

  if (!evictable) return false;
  map.delete(evictable.id);
  return true;
}

function scheduleExpiryPurge(): void {
  if (globalForBulkImport.caimifBulkImportExpiryTimer) {
    clearTimeout(globalForBulkImport.caimifBulkImportExpiryTimer);
  }

  const sessions = getSessionMap();
  const nearestExpiry = Math.min(...Array.from(sessions.values(), (session) => session.expiresAt));
  if (!Number.isFinite(nearestExpiry)) return;

  const delay = Math.max(0, nearestExpiry - Date.now());
  const timer = setTimeout(() => {
    globalForBulkImport.caimifBulkImportExpiryTimer = undefined;
    purgeExpiredSessions();
    scheduleExpiryPurge();
  }, delay);
  timer.unref();
  globalForBulkImport.caimifBulkImportExpiryTimer = timer;
}

/**
 * Registers parsed workbook data under an authenticated user's domain-isolated upload session ID
 * (after the temporary Excel file on disk has been read and deleted).
 */
export function createBulkImportSession(params: {
  domain: BulkImportDomain;
  userId: string;
  fileName: string;
  sheetName: string;
  headerRowNumber: number;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  columns: ParsedExcelColumn[];
  rows: ParsedExcelRow[];
}): BulkImportSession {
  purgeExpiredSessions();
  const map = getSessionMap();

  const estimatedSizeBytes = estimateSessionSizeBytes(params.columns, params.rows);
  if (estimatedSizeBytes > MAX_IMPORT_SESSION_BYTES) {
    throw new ConflictError(
      "The parsed spreadsheet is too large to keep for review. Please reduce its columns or rows and upload it again."
    );
  }

  // Keep the review workflow in process for now, but cap its aggregate footprint.
  // Never evict an import that is actively writing records to the database.
  while (
    map.size >= MAX_ACTIVE_IMPORT_SESSIONS ||
    getRetainedSessionBytes(map) + estimatedSizeBytes > MAX_RETAINED_IMPORT_BYTES
  ) {
    if (!evictCompletedSessionForCapacity(map)) {
      throw new ConflictError(
        "The import review queue is at capacity. Please complete or retry an existing import before uploading another file."
      );
    }
  }

  const now = Date.now();
  const session: BulkImportSession = {
    id: randomUUID(),
    domain: params.domain,
    userId: params.userId,
    fileName: params.fileName,
    sheetName: params.sheetName,
    headerRowNumber: params.headerRowNumber,
    totalDetectedRows: params.totalDetectedRows,
    skippedEmptyRows: params.skippedEmptyRows,
    columns: params.columns,
    rows: params.rows,
    createdAt: now,
    expiresAt: now + IMPORT_SESSION_TTL_MS,
    inFlight: false,
    consumed: false,
    estimatedSizeBytes,
  };

  map.set(session.id, session);
  scheduleExpiryPurge();
  return session;
}

/**
 * Retrieves an import session while strictly enforcing session existence, target domain,
 * expiration, ownership (`session.userId === userId`), and unconsumed status.
 */
export function getOwnedBulkImportSession(
  sessionId: string,
  userId: string,
  expectedDomain: BulkImportDomain
): BulkImportSession {
  purgeExpiredSessions();
  const session = getSessionMap().get(sessionId);

  if (!session || session.domain !== expectedDomain) {
    throw new NotFoundError(
      "Import session not found or has expired. Please re-upload your Excel file."
    );
  }

  if (session.userId !== userId) {
    throw new ForbiddenError(
      "You are not authorized to access another administrator's import session."
    );
  }

  if (session.consumed) {
    throw new ConflictError(
      "This Excel upload session has already been imported. Upload a new file to run another import."
    );
  }

  return session;
}

/**
 * Atomically claims an upload session before executing DB writes to block concurrent/duplicate imports.
 */
export function acquireBulkImportExecutionLock(
  sessionId: string,
  userId: string,
  expectedDomain: BulkImportDomain
): BulkImportSession {
  const session = getOwnedBulkImportSession(sessionId, userId, expectedDomain);

  if (session.inFlight) {
    throw new ConflictError(
      "An import is already running for this upload session."
    );
  }

  session.inFlight = true;
  return session;
}

export function completeBulkImportSession(sessionId: string): void {
  const session = getSessionMap().get(sessionId);
  if (session) {
    session.inFlight = false;
    session.consumed = true;
    // Clear parsed row buffer promptly once persisted
    session.rows = [];
    session.estimatedSizeBytes = 0;
    scheduleExpiryPurge();
  }
}

export function releaseBulkImportExecutionLock(sessionId: string): void {
  const session = getSessionMap().get(sessionId);
  if (session && !session.consumed) {
    session.inFlight = false;
  }
}
