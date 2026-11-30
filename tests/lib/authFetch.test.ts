import {
  authenticatedFetch,
  notifySessionEnded,
  performDetailedRefresh,
} from "@/lib/api/authFetch";

function mockJsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe("Client authenticatedFetch single-flight refresh", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    notifySessionEnded();
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("coalesces concurrent 401 refresh calls into a single /api/auth/refresh request", async () => {
    let refreshCalls = 0;
    let protectedCalls = 0;

    document.cookie = "csrf_token=test-csrf-value";

    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url === "/api/auth/refresh") {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        return mockJsonResponse(200, { success: true });
      }

      protectedCalls += 1;
      // First 2 parallel calls receive 401; retried calls after refresh succeed.
      if (protectedCalls <= 2) {
        return mockJsonResponse(401, { success: false });
      }

      return mockJsonResponse(200, { success: true, data: "ok" });
    }) as typeof fetch;

    notifySessionEnded();

    const [resA, resB] = await Promise.all([
      authenticatedFetch("/api/protected/a"),
      authenticatedFetch("/api/protected/b"),
    ]);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect(refreshCalls).toBe(1);

    // Calling performDetailedRefresh immediately within reuseRecentMs skips network.
    const reused = await performDetailedRefresh({ reuseRecentMs: 5_000 });
    expect(reused).toBe("refreshed");
    expect(refreshCalls).toBe(1);
  });
});
