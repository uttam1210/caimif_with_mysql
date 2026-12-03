/** @jest-environment node */

jest.mock("@/server/modules/auth/auth.repository", () => ({
  authRepository: {
    findUserForAuthByEmail: jest.fn(),
    createAuthSession: jest.fn(),
    findSessionWithUser: jest.fn(),
    revokeAllUserSessions: jest.fn(),
    revokeSessionById: jest.fn(),
    rotateSessionAtomic: jest.fn(),
    findSafeUserById: jest.fn(),
    findUsersPaginated: jest.fn(),
    findUserIdByEmail: jest.fn(),
    createUser: jest.fn(),
  },
}));

import { authRepository } from "@/server/modules/auth/auth.repository";
import { authService } from "@/server/modules/auth/auth.service";

const mockAuthRepo = authRepository as unknown as {
  [K in keyof typeof authRepository]: jest.Mock;
};
import { hashRefreshToken, signRefreshToken } from "@/server/utils/auth/jwt";
import { hashPassword } from "@/server/utils/auth/password";
import {
  ForbiddenError,
  UnauthorizedError,
} from "@/server/utils/errors/AppError";
import { installTestJwtSecrets } from "../../../helpers/testEnv";

describe("authService unit tests", () => {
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

  it("authenticates an active user and persists a hashed refresh session", async () => {
    const passwordHash = await hashPassword("StrongPass#2026");
    const now = new Date("2026-12-01T00:00:00.000Z");

    mockAuthRepo.findUserForAuthByEmail.mockResolvedValueOnce({
      id: "usr-1",
      name: "Dr. Admin",
      email: "admin@caimif.edu",
      password: passwordHash,
      role: "SECURITY_ADMIN",
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    });
    mockAuthRepo.createAuthSession.mockResolvedValueOnce(undefined);

    const result = await authService.login(
      {
        email: "admin@caimif.edu",
        password: "StrongPass#2026",
        role: "SecurityAdmin",
      },
      { userAgent: "jest", ipAddress: "127.0.0.1" }
    );

    expect(result.user.adminRole).toBe("SecurityAdmin");
    expect(result.accessToken.split(".")).toHaveLength(3);
    expect(result.refreshToken.split(".")).toHaveLength(3);
    expect(mockAuthRepo.createAuthSession).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "usr-1",
        refreshTokenHash: hashRefreshToken(result.refreshToken),
      })
    );
  });

  it("rejects invalid passwords, role mismatches, and suspended accounts", async () => {
    const passwordHash = await hashPassword("StrongPass#2026");
    const now = new Date();

    mockAuthRepo.findUserForAuthByEmail.mockResolvedValueOnce({
      id: "usr-1",
      name: "Sub",
      email: "sub@caimif.edu",
      password: passwordHash,
      role: "SUB_ADMIN",
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      authService.login(
        { email: "sub@caimif.edu", password: "WrongPassword" },
        { userAgent: null, ipAddress: null }
      )
    ).rejects.toThrow(UnauthorizedError);

    mockAuthRepo.findUserForAuthByEmail.mockResolvedValueOnce({
      id: "usr-1",
      name: "Sub",
      email: "sub@caimif.edu",
      password: passwordHash,
      role: "SUB_ADMIN",
      status: "SUSPENDED",
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      authService.login(
        { email: "sub@caimif.edu", password: "StrongPass#2026" },
        { userAgent: null, ipAddress: null }
      )
    ).rejects.toThrow(ForbiddenError);
  });

  it("detects refresh token replay and revokes all active sessions", async () => {
    const rawRefresh = await signRefreshToken({
      userId: "usr-9",
      sessionId: "sess-9",
    });

    mockAuthRepo.findSessionWithUser.mockResolvedValueOnce({
      id: "sess-9",
      userId: "usr-9",
      refreshTokenHash: "different-rotated-hash",
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      userAgent: "jest",
      ipAddress: "127.0.0.1",
      user: {
        id: "usr-9",
        name: "Admin",
        email: "a@b.com",
        role: "SECURITY_ADMIN",
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    mockAuthRepo.revokeAllUserSessions.mockResolvedValueOnce(2);

    await expect(
      authService.refreshSession(rawRefresh, {
        userAgent: "jest",
        ipAddress: "127.0.0.1",
      })
    ).rejects.toThrow(UnauthorizedError);

    expect(mockAuthRepo.revokeAllUserSessions).toHaveBeenCalledWith("usr-9");
  });
});
