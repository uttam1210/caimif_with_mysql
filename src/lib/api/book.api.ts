import { authenticatedFetch } from "./authFetch";
import type { AdminRole } from "@/components/admin/authenticationForm/types";
import type {
  BookBulkImportExecutionResult,
  BookBulkImportParseResult,
  BookBulkImportValidationResult,
  BookPagination,
  BookRecord,
  CreateBookPayload,
  UpdateBookPayload,
} from "@/components/admin/dashboard/book/types";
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

export interface FetchBooksParams {
  year?: number;
  domain?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedBooksResponse {
  items: BookRecord[];
  pagination: BookPagination;
}

const BOOKS_ENDPOINT = "/api/books";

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
 * Fetches paginated book publications from `/api/books` with optional filters.
 */
export async function fetchBooks(
  params: FetchBooksParams = {}
): Promise<PaginatedBooksResponse> {
  const searchParams = new URLSearchParams();
  if (params.year !== undefined) searchParams.set("year", String(params.year));
  if (params.domain) searchParams.set("domain", params.domain);
  if (params.search) searchParams.set("search", params.search);
  if (params.page !== undefined) searchParams.set("page", String(params.page));
  if (params.limit !== undefined) searchParams.set("limit", String(params.limit));

  const qs = searchParams.toString();
  const url = qs ? `${BOOKS_ENDPOINT}?${qs}` : BOOKS_ENDPOINT;

  const response = await fetch(url, {
    method: "GET",
    cache: "no-store",
  });

  return parseApiResponse<PaginatedBooksResponse>(response);
}

/**
 * Submits a new Book payload to `POST /api/books`.
 * Explicitly forwards only `book.prisma` attributes (`id` is generated server-side).
 */
export async function createBook(
  payload: CreateBookPayload,
  _userRole?: AdminRole
): Promise<BookRecord> {
  const sanitizedPayload: CreateBookPayload = {
    year: payload.year,
    domain: payload.domain,
    title: payload.title,
    bookAuthor: payload.bookAuthor,
    authorFromCaimif: payload.authorFromCaimif,
    otherAuthors: payload.otherAuthors,
    publisher: payload.publisher,
    indexing: payload.indexing,
    quartile: payload.quartile,
    weblink: payload.weblink,
  };

  const response = await authenticatedFetch(BOOKS_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...buildRoleHeaders(_userRole),
    },
    body: JSON.stringify(sanitizedPayload),
  });

  return parseApiResponse<BookRecord>(response);
}

/**
 * Partially updates an existing Book record via `PATCH /api/books/[id]`.
 */
export async function updateBook(
  bookId: string,
  payload: UpdateBookPayload,
  _userRole?: AdminRole
): Promise<BookRecord> {
  const response = await authenticatedFetch(`${BOOKS_ENDPOINT}/${encodeURIComponent(bookId)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...buildRoleHeaders(_userRole),
    },
    body: JSON.stringify(payload),
  });

  return parseApiResponse<BookRecord>(response);
}

/**
 * Deletes an existing Book record via `DELETE /api/books/[id]`.
 */
export async function deleteBook(
  bookId: string,
  _userRole?: AdminRole
): Promise<{ id: string }> {
  const response = await authenticatedFetch(`${BOOKS_ENDPOINT}/${encodeURIComponent(bookId)}`, {
    method: "DELETE",
    headers: buildRoleHeaders(_userRole),
  });

  return parseApiResponse<{ id: string }>(response);
}

/**
 * Fetches dynamic Book model attributes derived from Prisma `BookScalarFieldEnum`.
 */
export async function fetchBookBulkSchema(): Promise<{
  attributes: SpreadsheetAttributeMeta[];
}> {
  const response = await authenticatedFetch(
    `${BOOKS_ENDPOINT}/bulk-import/schema`,
    {
      method: "GET",
      cache: "no-store",
    }
  );

  return parseApiResponse<{ attributes: SpreadsheetAttributeMeta[] }>(response);
}

/**
 * Step 1: Uploads an `.xlsx` or `.csv` file to `/api/books/bulk-import/parse` using FormData
 * to extract dynamic Excel columns, sample rows, and Prisma Book schema attributes.
 */
export async function parseBookBulkExcel(
  file: File
): Promise<BookBulkImportParseResult> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await authenticatedFetch(
    `${BOOKS_ENDPOINT}/bulk-import/parse`,
    {
      method: "POST",
      body: formData,
    }
  );

  return parseApiResponse<BookBulkImportParseResult>(response);
}

/**
 * Step 3: Validates user column mappings and all parsed Excel rows server-side
 * without inserting records into MySQL.
 */
export async function validateBookBulkImport(payload: {
  uploadSessionId: string;
  mappings: Record<string, string>;
}): Promise<BookBulkImportValidationResult> {
  const response = await authenticatedFetch(
    `${BOOKS_ENDPOINT}/bulk-import/validate`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  return parseApiResponse<BookBulkImportValidationResult>(response);
}

/**
 * Step 4: Executes validated Book bulk insertion inside a Prisma transaction.
 */
export async function executeBookBulkImport(payload: {
  uploadSessionId: string;
  mappings: Record<string, string>;
}): Promise<BookBulkImportExecutionResult> {
  const response = await authenticatedFetch(
    `${BOOKS_ENDPOINT}/bulk-import/execute`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  return parseApiResponse<BookBulkImportExecutionResult>(response);
}
