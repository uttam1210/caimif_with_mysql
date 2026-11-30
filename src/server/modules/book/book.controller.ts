import type { NextRequest, NextResponse } from "next/server";
import { requireAdminRole } from "@/server/middlewares/adminAuth";
import { parseExcelUploadWithMulter } from "@/server/middlewares/excelMulterUpload";
import {
  handleControllerError,
  parseJsonBody,
  sendSuccess,
} from "@/server/utils/http/apiResponse";
import { bookService } from "./book.service";
import {
  validateCreateBookPayload,
  validateListBooksQuery,
  validateUpdateBookPayload,
} from "./book.validation";
import {
  bookBulkImportService,
  parseBookBulkImportActionBody,
} from "./bookBulkImport.service";

const CONTROLLER_LABEL = "BookController";

/**
 * Controller handling HTTP translation, input validation, and role checks for Book APIs.
 */
export const bookController = {
  async listBooks(request: NextRequest): Promise<NextResponse> {
    try {
      const query = validateListBooksQuery(request.nextUrl.searchParams);
      const result = await bookService.listBooks(query);
      return sendSuccess(result, "Book publications retrieved successfully.");
    } catch (error) {
      return handleControllerError(error, CONTROLLER_LABEL);
    }
  },

  async getBookById(bookId: string): Promise<NextResponse> {
    try {
      const book = await bookService.getBookById(bookId);
      return sendSuccess(book, "Book publication retrieved successfully.");
    } catch (error) {
      return handleControllerError(error, CONTROLLER_LABEL);
    }
  },

  async createBook(request: NextRequest): Promise<NextResponse> {
    try {
      await requireAdminRole(request, ["SecurityAdmin", "SubAdmin"]);
      const body = await parseJsonBody(request);
      const validated = validateCreateBookPayload(body);
      const created = await bookService.createBook(validated);
      return sendSuccess(created, "Book publication created successfully.", 201);
    } catch (error) {
      return handleControllerError(error, CONTROLLER_LABEL);
    }
  },

  async updateBook(
    request: NextRequest,
    bookId: string
  ): Promise<NextResponse> {
    try {
      await requireAdminRole(request, ["SecurityAdmin", "SubAdmin"]);
      const body = await parseJsonBody(request);
      const validated = validateUpdateBookPayload(body);
      const updated = await bookService.updateBook(bookId, validated);
      return sendSuccess(updated, "Book publication updated successfully.");
    } catch (error) {
      return handleControllerError(error, CONTROLLER_LABEL);
    }
  },

  async deleteBook(
    request: NextRequest,
    bookId: string
  ): Promise<NextResponse> {
    try {
      await requireAdminRole(request, ["SecurityAdmin", "SubAdmin"]);
      await bookService.deleteBook(bookId);
      return sendSuccess({ id: bookId }, "Book publication deleted successfully.");
    } catch (error) {
      return handleControllerError(error, CONTROLLER_LABEL);
    }
  },

  async getBulkImportSchema(request: NextRequest): Promise<NextResponse> {
    try {
      await requireAdminRole(request, ["SecurityAdmin"]);
      const attributes = bookBulkImportService.getBookImportSchema();
      return sendSuccess(
        { attributes },
        "Book schema metadata retrieved successfully."
      );
    } catch (error) {
      return handleControllerError(error, CONTROLLER_LABEL);
    }
  },

  async parseBulkImportExcel(request: NextRequest): Promise<NextResponse> {
    try {
      const authContext = await requireAdminRole(request, ["SecurityAdmin"]);
      const upload = await parseExcelUploadWithMulter(request);
      const parsed = await bookBulkImportService.parseExcelUpload(
        upload,
        authContext.userId
      );
      return sendSuccess(parsed, "Excel workbook parsed successfully.");
    } catch (error) {
      return handleControllerError(error, CONTROLLER_LABEL);
    }
  },

  async validateBulkImport(request: NextRequest): Promise<NextResponse> {
    try {
      const authContext = await requireAdminRole(request, ["SecurityAdmin"]);
      const body = await parseJsonBody(request);
      const { uploadSessionId, mappings } = parseBookBulkImportActionBody(body);
      const validation = await bookBulkImportService.validateMappedRows({
        uploadSessionId,
        userId: authContext.userId,
        mappings,
      });
      return sendSuccess(validation, "Mapped book rows validated successfully.");
    } catch (error) {
      return handleControllerError(error, CONTROLLER_LABEL);
    }
  },

  async executeBulkImport(request: NextRequest): Promise<NextResponse> {
    try {
      const authContext = await requireAdminRole(request, ["SecurityAdmin"]);
      const body = await parseJsonBody(request);
      const { uploadSessionId, mappings } = parseBookBulkImportActionBody(body);
      const summary = await bookBulkImportService.executeBulkImport({
        uploadSessionId,
        userId: authContext.userId,
        mappings,
      });
      return sendSuccess(summary, summary.summaryMessage);
    } catch (error) {
      return handleControllerError(error, CONTROLLER_LABEL);
    }
  },
};
