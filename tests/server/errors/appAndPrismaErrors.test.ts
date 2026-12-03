/** @jest-environment node */

import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@/server/utils/errors/AppError";
import { isPrismaUniqueConstraintError } from "@/server/utils/errors/prismaErrors";
import {
  optionalNullableText,
  optionalNullableUrl,
} from "@/server/utils/validation/commonSchemas";

describe("AppError hierarchy & Prisma/common schema helpers", () => {
  it("constructs typed HTTP errors with expected status codes and error codes", () => {
    const valErr = new ValidationError("Bad input", { field: "title" });
    expect(valErr).toBeInstanceOf(AppError);
    expect(valErr.statusCode).toBe(400);
    expect(valErr.code).toBe("VALIDATION_ERROR");
    expect(valErr.details).toEqual({ field: "title" });

    expect(new UnauthorizedError().statusCode).toBe(401);
    expect(new ForbiddenError().statusCode).toBe(403);
    expect(new NotFoundError().statusCode).toBe(404);
    expect(new ConflictError("Duplicate").statusCode).toBe(409);
  });

  it("detects Prisma P2002 unique constraint errors safely", () => {
    expect(isPrismaUniqueConstraintError({ code: "P2002" })).toBe(true);
    expect(isPrismaUniqueConstraintError({ code: "P2025" })).toBe(false);
    expect(isPrismaUniqueConstraintError(new Error("boom"))).toBe(false);
    expect(isPrismaUniqueConstraintError(null)).toBe(false);
  });

  it("normalizes optional nullable text and validates http(s) URLs", () => {
    const textSchema = optionalNullableText(10);
    expect(textSchema.parse("  hello  ")).toBe("hello");
    expect(textSchema.parse("   ")).toBeNull();
    expect(textSchema.safeParse("12345678901").success).toBe(false);

    expect(optionalNullableUrl.parse("  ")).toBeNull();
    expect(optionalNullableUrl.parse("https://caimif.sharda.ac.in/demo")).toBe(
      "https://caimif.sharda.ac.in/demo"
    );
    expect(optionalNullableUrl.safeParse("javascript:alert(1)").success).toBe(false);
    expect(optionalNullableUrl.safeParse("not-a-url").success).toBe(false);
  });
});
