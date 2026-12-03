jest.mock("@/lib/api/authFetch", () => ({
  authenticatedFetch: jest.fn(),
  ensureCsrfToken: jest.fn(),
  markSessionAuthenticated: jest.fn(),
  notifySessionEnded: jest.fn(),
  performSingleFlightRefresh: jest.fn(),
}));

import {
  fetchCurrentUser,
  loginAdmin,
  logoutCurrentSession,
} from "@/lib/api/auth.api";
import {
  authenticatedFetch,
  ensureCsrfToken,
  markSessionAuthenticated,
  notifySessionEnded,
} from "@/lib/api/authFetch";

const mockAuthFetch = authenticatedFetch as jest.Mock;
const mockEnsureCsrf = ensureCsrfToken as jest.Mock;
const mockMarkAuth = markSessionAuthenticated as jest.Mock;
const mockNotifyEnded = notifySessionEnded as jest.Mock;

describe("auth.api client helpers", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("logs in admin credentials and marks client session authenticated", async () => {
    const user = { id: "u1", email: "admin@caimif.edu", adminRole: "SecurityAdmin" };
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: { user } }),
    })) as unknown as typeof fetch;

    const result = await loginAdmin({
      email: "admin@caimif.edu",
      password: "Password#123",
      role: "SecurityAdmin",
    });

    expect(result.user.email).toBe("admin@caimif.edu");
    expect(mockMarkAuth).toHaveBeenCalledTimes(1);
  });

  it("fetches current user via authenticatedFetch", async () => {
    mockAuthFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: { user: { id: "u1", name: "Admin" } },
      }),
    });

    const data = await fetchCurrentUser();
    expect(data.user.name).toBe("Admin");
    expect(mockAuthFetch).toHaveBeenCalledWith(
      "/api/auth/me",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("sends CSRF header on logoutCurrentSession and clears local session state", async () => {
    mockEnsureCsrf.mockResolvedValueOnce("csrf-123");
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: { loggedOut: true } }),
    })) as unknown as typeof fetch;

    const res = await logoutCurrentSession();
    expect(res.loggedOut).toBe(true);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/auth/logout",
      expect.objectContaining({
        method: "POST",
        headers: { "x-csrf-token": "csrf-123" },
      })
    );
    expect(mockNotifyEnded).toHaveBeenCalledTimes(1);
  });
});
