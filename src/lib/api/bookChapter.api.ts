import { authenticatedFetch } from "./authFetch";
import type { AdminRole } from "@/components/admin/authenticationForm/types";
import type {
  BookChapterBulkImportExecutionResult,
  BookChapterBulkImportParseResult,
  BookChapterBulkImportValidationResult,
  BookChapterPagination,
  BookChapterRecord,
  CreateBookChapterPayload,
  UpdateBookChapterPayload,
} from "@/components/admin/dashboard/bookChapter/types";
import type { SpreadsheetAttributeMeta } from "@/components/admin/dashboard/shared/bulkImport/types";

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code?: string;
    message?: string;
  };
}

export interface FetchBookChaptersParams {
  year?: number;
  domain?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedBookChaptersResponse {
  items: BookChapterRecord[];
  pagination: BookChapterPagination;
}

const BOOK_CHAPTERS_ENDPOINT = "/api/book-chapters";

/**
 * Unwraps standard API responses and throws descriptive error messages on failure.
 */
async function parseApiResponse<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !payload?.success) {
    const errorMessage =
      payload?.error?.message ||
      payload?.message ||
      `Request failed with status ${response.status}.`;
    throw new Error(errorMessage);
  }

  return payload.data as T;
}

function buildRoleHeaders(__userRole?: AdminRole): HeadersInit {
  void __userRole;
  return {};
}

/**
 * Fetches paginated book chapter publications from `/api/book-chapters` with optional filters.
 */
export async function fetchBookChapters(
  params: FetchBookChaptersParams = {}
): Promise<PaginatedBookChaptersResponse> {
  const searchParams = new URLSearchParams();
  if (params.year !== undefined) searchParams.set("year", String(params.year));
  if (params.domain) searchParams.set("domain", params.domain);
  if (params.search) searchParams.set("search", params.search);
  if (params.page !== undefined) searchParams.set("page", String(params.page));
  if (params.limit !== undefined) searchParams.set("limit", String(params.limit));

  const qs = searchParams.toString();
  const url = qs ? `${BOOK_CHAPTERS_ENDPOINT}?${qs}` : BOOK_CHAPTERS_ENDPOINT;

  const response = await fetch(url, {
    method: "GET",
    cache: "no-store",
  });

  return parseApiResponse<PaginatedBookChaptersResponse>(response);
}

/**
 * Submits a new Book Chapter payload to `POST /api/book-chapters`.
 * Explicitly forwards only `bookChapter.prisma` attributes (`id` is generated server-side).
 */
export async function createBookChapter(
  payload: CreateBookChapterPayload,
  _userRole?: AdminRole
): Promise<BookChapterRecord> {
  const sanitizedPayload: CreateBookChapterPayload = {
    year: payload.year,
    domain: payload.domain,
    chapterTitle: payload.chapterTitle,
    bookName: payload.bookName,
    authorFromCaimif: payload.authorFromCaimif,
    otherAuthors: payload.otherAuthors,
    publisher: payload.publisher,
    indexing: payload.indexing,
    quartile: payload.quartile,
    weblink: payload.weblink,
  };

  const response = await authenticatedFetch(BOOK_CHAPTERS_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...buildRoleHeaders(_userRole),
    },
    body: JSON.stringify(sanitizedPayload),
  });

  return parseApiResponse<BookChapterRecord>(response);
}

/**
 * Partially updates an existing Book Chapter record via `PATCH /api/book-chapters/[id]`.
 */
export async function updateBookChapter(
  chapterId: string,
  payload: UpdateBookChapterPayload,
  _userRole?: AdminRole
): Promise<BookChapterRecord> {
  const response = await authenticatedFetch(
    `${BOOK_CHAPTERS_ENDPOINT}/${encodeURIComponent(chapterId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...buildRoleHeaders(_userRole),
      },
      body: JSON.stringify(payload),
    }
  );

  return parseApiResponse<BookChapterRecord>(response);
}

/**
 * Deletes an existing Book Chapter record via `DELETE /api/book-chapters/[id]`.
 */
export async function deleteBookChapter(
  chapterId: string,
  _userRole?: AdminRole
): Promise<{ id: string }> {
  const response = await authenticatedFetch(
    `${BOOK_CHAPTERS_ENDPOINT}/${encodeURIComponent(chapterId)}`,
    {
      method: "DELETE",
      headers: buildRoleHeaders(_userRole),
    }
  );

  return parseApiResponse<{ id: string }>(response);
}

/**
 * Fetches dynamic BookChapter model attributes derived from Prisma `BookChapterScalarFieldEnum`.
 */
export async function fetchBookChapterBulkSchema(): Promise<{
  attributes: SpreadsheetAttributeMeta[];
}> {
  const response = await authenticatedFetch(
    `${BOOK_CHAPTERS_ENDPOINT}/bulk-import/schema`,
    {
      method: "GET",
      cache: "no-store",
    }
  );

  return parseApiResponse<{ attributes: SpreadsheetAttributeMeta[] }>(response);
}

/**
 * Step 1: Uploads an `.xlsx` or `.csv` file to `/api/book-chapters/bulk-import/parse` using FormData
 * to extract dynamic Excel columns, sample rows, and Prisma BookChapter schema attributes.
 */
export async function parseBookChapterBulkExcel(
  file: File
): Promise<BookChapterBulkImportParseResult> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await authenticatedFetch(
    `${BOOK_CHAPTERS_ENDPOINT}/bulk-import/parse`,
    {
      method: "POST",
      body: formData,
    }
  );

  return parseApiResponse<BookChapterBulkImportParseResult>(response);
}

/**
 * Step 3: Validates user column mappings and all parsed Excel rows server-side
 * without inserting records into MySQL.
 */
export async function validateBookChapterBulkImport(payload: {
  uploadSessionId: string;
  mappings: Record<string, string>;
}): Promise<BookChapterBulkImportValidationResult> {
  const response = await authenticatedFetch(
    `${BOOK_CHAPTERS_ENDPOINT}/bulk-import/validate`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  return parseApiResponse<BookChapterBulkImportValidationResult>(response);
}

/**
 * Step 4: Executes validated BookChapter bulk insertion inside a Prisma transaction.
 */
export async function executeBookChapterBulkImport(payload: {
  uploadSessionId: string;
  mappings: Record<string, string>;
}): Promise<BookChapterBulkImportExecutionResult> {
  const response = await authenticatedFetch(
    `${BOOK_CHAPTERS_ENDPOINT}/bulk-import/execute`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  return parseApiResponse<BookChapterBulkImportExecutionResult>(response);
}
