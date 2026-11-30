/** @jest-environment node */

import {
  ConflictError,
  NotFoundError,
} from "@/server/utils/errors/AppError";
import {
  handleControllerError,
  sendSuccess,
} from "@/server/utils/http/apiResponse";

describe("HTTP response & AppError translation", () => {
  it("formats sendSuccess and typed AppError envelopes consistently", async () => {
    const okRes = sendSuccess({ count: 3 }, "Fetched successfully", 201);
    expect(okRes.status).toBe(201);
    await expect(okRes.json()).resolves.toEqual({
      success: true,
      data: { count: 3 },
      message: "Fetched successfully",
    });

    const conflictRes = handleControllerError(
      new ConflictError("Duplicate ISSN", { field: "issn" }),
      "TestContext"
    );
    expect(conflictRes.status).toBe(409);
    await expect(conflictRes.json()).resolves.toEqual({
      success: false,
      error: {
        code: "CONFLICT",
        message: "Duplicate ISSN",
        details: { field: "issn" },
      },
    });

    const notFoundRes = handleControllerError(
      new NotFoundError(),
      "TestContext"
    );
    expect(notFoundRes.status).toBe(404);
  });

  it("masks unexpected internal errors behind 500 INTERNAL_SERVER_ERROR", async () => {
    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    try {
      const res = handleControllerError(
        new Error("Sensitive SQL connection string detail"),
        "TestContext"
      );
      expect(res.status).toBe(500);
      await expect(res.json()).resolves.toEqual({
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "An unexpected server error occurred.",
          details: null,
        },
      });
    } finally {
      consoleSpy.mockRestore();
    }
  });
});
