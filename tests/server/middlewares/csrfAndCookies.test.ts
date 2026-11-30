/** @jest-environment node */

import { NextRequest, NextResponse } from "next/server";
import { assertCsrfProtection } from "@/server/middlewares/csrf";
import {
  ACCESS_TOKEN_COOKIE_NAME,
  CSRF_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
  SESSION_HINT_COOKIE_NAME,
  clearAuthCookies,
  generateCsrfToken,
  setAuthCookies,
} from "@/server/utils/auth/cookies";
import { ForbiddenError } from "@/server/utils/errors/AppError";

describe("CSRF protection middleware & auth cookies", () => {
  it("allows safe HTTP methods without CSRF headers", () => {
    const req = new NextRequest("http://localhost:3000/api/books", {
      method: "GET",
    });
    expect(() => assertCsrfProtection(req)).not.toThrow();
  });

  it("blocks cross-site Sec-Fetch-Site requests", () => {
    const csrf = generateCsrfToken();
    const req = new NextRequest("http://localhost:3000/api/books", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "sec-fetch-site": "cross-site",
        "x-csrf-token": csrf,
        cookie: `${CSRF_TOKEN_COOKIE_NAME}=${csrf}`,
      },
    });

    expect(() => assertCsrfProtection(req)).toThrow(ForbiddenError);
  });

  it("blocks mismatched Origin or mismatched X-CSRF-Token", () => {
    const csrf = generateCsrfToken();

    const badOriginReq = new NextRequest("http://localhost:3000/api/books", {
      method: "DELETE",
      headers: {
        host: "localhost:3000",
        origin: "https://evil.example",
        "sec-fetch-site": "same-origin",
        "x-csrf-token": csrf,
        cookie: `${CSRF_TOKEN_COOKIE_NAME}=${csrf}`,
      },
    });
    expect(() => assertCsrfProtection(badOriginReq)).toThrow(ForbiddenError);

    const badTokenReq = new NextRequest("http://localhost:3000/api/books", {
      method: "PATCH",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
        "x-csrf-token": "wrong-token",
        cookie: `${CSRF_TOKEN_COOKIE_NAME}=${csrf}`,
      },
    });
    expect(() => assertCsrfProtection(badTokenReq)).toThrow(ForbiddenError);
  });

  it("accepts matching same-origin double-submit CSRF headers", () => {
    const csrf = generateCsrfToken();
    const req = new NextRequest("http://localhost:3000/api/books", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
        "x-csrf-token": csrf,
        cookie: `${CSRF_TOKEN_COOKIE_NAME}=${csrf}`,
      },
    });

    expect(() => assertCsrfProtection(req)).not.toThrow();
  });

  it("sets and clears HttpOnly auth cookies, CSRF cookie, and session hint cookie", () => {
    const res = NextResponse.json({ ok: true });
    const issuedCsrf = setAuthCookies(res, {
      accessToken: "acc.jwt.val",
      refreshToken: "ref.jwt.val",
    });

    expect(issuedCsrf).toHaveLength(64);
    expect(res.cookies.get(ACCESS_TOKEN_COOKIE_NAME)?.httpOnly).toBe(true);
    expect(res.cookies.get(ACCESS_TOKEN_COOKIE_NAME)?.path).toBe("/");
    expect(res.cookies.get(REFRESH_TOKEN_COOKIE_NAME)?.httpOnly).toBe(true);
    expect(res.cookies.get(REFRESH_TOKEN_COOKIE_NAME)?.path).toBe("/api/auth");
    expect(res.cookies.get(CSRF_TOKEN_COOKIE_NAME)?.httpOnly).toBe(false);
    expect(res.cookies.get(SESSION_HINT_COOKIE_NAME)?.value).toBe("1");

    clearAuthCookies(res);
    expect(res.cookies.get(ACCESS_TOKEN_COOKIE_NAME)?.value).toBe("");
    expect(res.cookies.get(ACCESS_TOKEN_COOKIE_NAME)?.maxAge).toBe(0);
    expect(res.cookies.get(REFRESH_TOKEN_COOKIE_NAME)?.value).toBe("");
    expect(res.cookies.get(SESSION_HINT_COOKIE_NAME)?.value).toBe("");
  });
});
