/** @jest-environment node */

const mockFindUniqueUser = jest.fn();

jest.mock("@/server/database/prisma", () => ({
  getPrisma: jest.fn(() => ({
    user: {
      findUnique: mockFindUniqueUser,
    },
  })),
}));

import { NextRequest } from "next/server";
import { requireAdminRole } from "@/server/middlewares/adminAuth";
import {
  ACCESS_TOKEN_COOKIE_NAME,
  CSRF_TOKEN_COOKIE_NAME,
  generateCsrfToken,
} from "@/server/utils/auth/cookies";
import { signAccessToken } from "@/server/utils/auth/jwt";
import {
  ForbiddenError,
  UnauthorizedError,
} from "@/server/utils/errors/AppError";
import { installTestJwtSecrets } from "../../helpers/testEnv";

describe("Admin RBAC authentication middleware", () => {
  let restoreSecrets: () => void;

  beforeAll(() => {
    restoreSecrets = installTestJwtSecrets();
  });

  afterAll(() => {
    restoreSecrets();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("rejects requests with neither bearer token nor access cookie", async () => {
    const req = new NextRequest("http://localhost:3000/api/events", {
      method: "POST",
    });

    await expect(requireAdminRole(req, ["SecurityAdmin", "SubAdmin"])).rejects.toThrow(
      UnauthorizedError
    );
  });

  it("authorizes an active user matching Bearer token and allowed role", async () => {
    const token = await signAccessToken({
      userId: "user-1",
      role: "SECURITY_ADMIN",
    });

    mockFindUniqueUser.mockResolvedValueOnce({
      id: "user-1",
      name: "Root Admin",
      email: "admin@caimif.edu",
      role: "SECURITY_ADMIN",
      status: "ACTIVE",
    });

    const req = new NextRequest("http://localhost:3000/api/users", {
      method: "GET",
      headers: {
        authorization: `Bearer ${token}`,
      },
    });

    const ctx = await requireAdminRole(req, ["SecurityAdmin"]);
    expect(ctx).toEqual({
      userId: "user-1",
      dbRole: "SECURITY_ADMIN",
      role: "SecurityAdmin",
      name: "Root Admin",
      email: "admin@caimif.edu",
      subject: "user-1",
    });
  });

  it("enforces CSRF on cookie-authenticated state-changing requests", async () => {
    const token = await signAccessToken({
      userId: "user-2",
      role: "SUB_ADMIN",
    });

    const reqWithoutCsrf = new NextRequest("http://localhost:3000/api/events", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
        cookie: `${ACCESS_TOKEN_COOKIE_NAME}=${token}`,
      },
    });

    await expect(requireAdminRole(reqWithoutCsrf, ["SubAdmin"])).rejects.toThrow(
      ForbiddenError
    );

    const csrf = generateCsrfToken();
    mockFindUniqueUser.mockResolvedValueOnce({
      id: "user-2",
      name: "Sub Admin",
      email: "sub@caimif.edu",
      role: "SUB_ADMIN",
      status: "ACTIVE",
    });

    const reqWithCsrf = new NextRequest("http://localhost:3000/api/events", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
        "x-csrf-token": csrf,
        cookie: `${ACCESS_TOKEN_COOKIE_NAME}=${token}; ${CSRF_TOKEN_COOKIE_NAME}=${csrf}`,
      },
    });

    const ctx = await requireAdminRole(reqWithCsrf, ["SecurityAdmin", "SubAdmin"]);
    expect(ctx.role).toBe("SubAdmin");
  });

  it("blocks suspended users and role mismatches", async () => {
    const token = await signAccessToken({
      userId: "user-3",
      role: "SUB_ADMIN",
    });

    mockFindUniqueUser.mockResolvedValueOnce({
      id: "user-3",
      name: "Sub Admin",
      email: "sub@caimif.edu",
      role: "SUB_ADMIN",
      status: "SUSPENDED",
    });

    const req = new NextRequest("http://localhost:3000/api/events", {
      method: "GET",
      headers: { authorization: `Bearer ${token}` },
    });

    await expect(requireAdminRole(req, ["SubAdmin"])).rejects.toThrow(ForbiddenError);

    mockFindUniqueUser.mockResolvedValueOnce({
      id: "user-3",
      name: "Sub Admin",
      email: "sub@caimif.edu",
      role: "SUB_ADMIN",
      status: "ACTIVE",
    });

    await expect(requireAdminRole(req, ["SecurityAdmin"])).rejects.toThrow(
      ForbiddenError
    );
  });
});
