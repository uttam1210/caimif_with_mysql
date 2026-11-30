/** @jest-environment node */

import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  hashRefreshToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "@/server/utils/auth/jwt";
import { AppError, UnauthorizedError } from "@/server/utils/errors/AppError";
import {
  TEST_ACCESS_SECRET,
  installTestJwtSecrets,
} from "../../helpers/testEnv";

describe("Auth JWT utilities", () => {
  let restoreJwtSecrets: (() => void) | null = null;

  beforeAll(() => {
    restoreJwtSecrets = installTestJwtSecrets();
  });

  afterAll(() => {
    restoreJwtSecrets?.();
  });

  it("signs and verifies access tokens with 5-minute TTL and expected claims", async () => {
    const token = await signAccessToken({
      userId: "usr_security_1",
      role: "SECURITY_ADMIN",
    });

    const verified = await verifyAccessToken(token);
    expect(verified.sub).toBe("usr_security_1");
    expect(verified.role).toBe("SECURITY_ADMIN");
    expect(verified.type).toBe("access");
    expect(verified.exp - verified.iat).toBe(ACCESS_TOKEN_TTL_SECONDS);
  });

  it("signs and verifies refresh tokens with 30-day TTL and session claims", async () => {
    const token = await signRefreshToken({
      userId: "usr_sub_2",
      sessionId: "sess_abc_123",
    });

    const verified = await verifyRefreshToken(token);
    expect(verified.sub).toBe("usr_sub_2");
    expect(verified.sid).toBe("sess_abc_123");
    expect(verified.type).toBe("refresh");
    expect(verified.jti.length).toBeGreaterThan(0);
    expect(verified.exp - verified.iat).toBe(REFRESH_TOKEN_TTL_SECONDS);
  });

  it("rejects cross-use between access and refresh token verifiers", async () => {
    const accessToken = await signAccessToken({
      userId: "usr_1",
      role: "SUB_ADMIN",
    });
    const refreshToken = await signRefreshToken({
      userId: "usr_1",
      sessionId: "sess_1",
    });

    await expect(verifyAccessToken(refreshToken)).rejects.toThrow(
      UnauthorizedError
    );
    await expect(verifyRefreshToken(accessToken)).rejects.toThrow(
      UnauthorizedError
    );
  });

  it("rejects identical ACCESS_TOKEN_SECRET and REFRESH_TOKEN_SECRET", async () => {
    const savedRefresh = process.env.REFRESH_TOKEN_SECRET;
    process.env.REFRESH_TOKEN_SECRET = TEST_ACCESS_SECRET;

    try {
      await expect(
        signAccessToken({ userId: "usr_1", role: "SECURITY_ADMIN" })
      ).rejects.toMatchObject({
        code: "AUTH_CONFIGURATION_ERROR",
      });
      await expect(
        signAccessToken({ userId: "usr_1", role: "SECURITY_ADMIN" })
      ).rejects.toBeInstanceOf(AppError);
    } finally {
      process.env.REFRESH_TOKEN_SECRET = savedRefresh;
    }
  });

  it("hashes refresh tokens deterministically via SHA-256 hex digest", () => {
    const digestA = hashRefreshToken("sample-refresh-jwt");
    const digestB = hashRefreshToken("sample-refresh-jwt");
    const digestC = hashRefreshToken("different-refresh-jwt");

    expect(digestA).toHaveLength(64);
    expect(digestA).toBe(digestB);
    expect(digestA).not.toBe(digestC);
  });
});
