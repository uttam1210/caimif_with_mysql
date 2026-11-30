"use client";

const CSRF_COOKIE_NAME = "csrf_token";
const CSRF_BOOTSTRAP_ENDPOINT = "/api/auth/csrf";
const AUTH_REFRESH_ENDPOINT = "/api/auth/refresh";
const AUTH_BROADCAST_CHANNEL = "caimif_auth_sync";
const WEB_LOCK_NAME = "caimif_auth_refresh_lock";
const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export type RefreshSessionOutcome =
  | "refreshed"
  | "auth_invalid"
  | "network_error";

export interface SingleFlightRefreshOptions {
  /**
   * Skips calling `/api/auth/refresh` if a successful login or refresh already occurred
   * at or after this epoch timestamp (e.g., another parallel request/tab already rotated the token).
   */
  minAcceptableRefreshAt?: number;
  /**
   * Skips redundant refreshes if a valid session refresh occurred within the last `reuseRecentMs`.
   */
  reuseRecentMs?: number;
}

type AuthBroadcastEvent =
  | { type: "REFRESH_SUCCEEDED"; at: number }
  | { type: "SESSION_ENDED" };

let activeRefreshPromise: Promise<RefreshSessionOutcome> | null = null;
let lastRefreshSuccessAt = 0;
let broadcastChannelInstance: BroadcastChannel | null = null;
const sessionEndedListeners = new Set<() => void>();

function getAuthBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }

  if (!broadcastChannelInstance) {
    broadcastChannelInstance = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
    broadcastChannelInstance.addEventListener(
      "message",
      (event: MessageEvent<AuthBroadcastEvent>) => {
        const data = event.data;
        if (!data || typeof data !== "object") return;

        if (data.type === "REFRESH_SUCCEEDED" && typeof data.at === "number") {
          lastRefreshSuccessAt = Math.max(lastRefreshSuccessAt, data.at);
        } else if (data.type === "SESSION_ENDED") {
          lastRefreshSuccessAt = 0;
          sessionEndedListeners.forEach((listener) => listener());
        }
      }
    );
  }

  return broadcastChannelInstance;
}

function broadcastAuthEvent(event: AuthBroadcastEvent): void {
  const channel = getAuthBroadcastChannel();
  channel?.postMessage(event);
}

/**
 * Records the timestamp of a successful login/refresh so proactive timers and StrictMode/tab locks
 * do not trigger redundant `POST /api/auth/refresh` calls. Stores only an in-memory timestamp (no tokens).
 */
export function markSessionAuthenticated(at: number = Date.now()): void {
  lastRefreshSuccessAt = Math.max(lastRefreshSuccessAt, at);
  broadcastAuthEvent({ type: "REFRESH_SUCCEEDED", at: lastRefreshSuccessAt });
}

/**
 * Resets local refresh tracking and notifies open admin tabs when the session is explicitly ended or revoked.
 */
export function notifySessionEnded(): void {
  lastRefreshSuccessAt = 0;
  broadcastAuthEvent({ type: "SESSION_ENDED" });
}

export function getLastRefreshSuccessAt(): number {
  return lastRefreshSuccessAt;
}

/**
 * Subscribes to cross-tab / terminal `401`/`403` session-termination signals.
 */
export function subscribeToSessionEnded(onEnded: () => void): () => void {
  getAuthBroadcastChannel();
  sessionEndedListeners.add(onEnded);
  return () => {
    sessionEndedListeners.delete(onEnded);
  };
}

/**
 * Reads the readable `csrf_token` double-submit cookie from `document.cookie`.
 */
export function getCsrfTokenFromCookie(): string | null {
  if (typeof document === "undefined") {
    return null;
  }

  const pairs = document.cookie.split(";");
  for (const pair of pairs) {
    const [rawKey, ...rawValue] = pair.split("=");
    if (rawKey?.trim() === CSRF_COOKIE_NAME) {
      const value = rawValue.join("=").trim();
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

/**
 * Ensures the browser has a valid `csrf_token` cookie before issuing state-changing requests.
 */
export async function ensureCsrfToken(): Promise<string | null> {
  const existing = getCsrfTokenFromCookie();
  if (existing) {
    return existing;
  }

  await fetch(CSRF_BOOTSTRAP_ENDPOINT, {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  }).catch(() => undefined);

  return getCsrfTokenFromCookie();
}

function wasRecentlyRefreshed(options: SingleFlightRefreshOptions): boolean {
  if (lastRefreshSuccessAt <= 0) {
    return false;
  }

  if (
    options.minAcceptableRefreshAt !== undefined &&
    lastRefreshSuccessAt >= options.minAcceptableRefreshAt
  ) {
    return true;
  }

  if (
    options.reuseRecentMs !== undefined &&
    Date.now() - lastRefreshSuccessAt < options.reuseRecentMs
  ) {
    return true;
  }

  return false;
}

async function runLockedRefreshRequest(
  options: SingleFlightRefreshOptions
): Promise<RefreshSessionOutcome> {
  // Initialize listener early so peer tab updates received while waiting on the lock are visible
  getAuthBroadcastChannel();

  const execute = async (): Promise<RefreshSessionOutcome> => {
    if (wasRecentlyRefreshed(options)) {
      return "refreshed";
    }

    try {
      const csrfToken = await ensureCsrfToken();
      const headers = new Headers();
      if (csrfToken) {
        headers.set("x-csrf-token", csrfToken);
      }

      const response = await fetch(AUTH_REFRESH_ENDPOINT, {
        method: "POST",
        credentials: "same-origin",
        headers,
      });

      if (response.ok) {
        markSessionAuthenticated(Date.now());
        return "refreshed";
      }

      if (response.status === 401 || response.status === 403) {
        notifySessionEnded();
        return "auth_invalid";
      }

      return "network_error";
    } catch {
      return "network_error";
    }
  };

  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request(WEB_LOCK_NAME, execute);
  }

  return execute();
}

/**
 * Coordinates single-flight + cross-tab locked token rotation via `POST /api/auth/refresh`.
 * Ensures React StrictMode double-invocations, parallel API requests, and multiple admin tabs
 * never send concurrent duplicate refresh requests with the same `refresh_token`.
 */
export async function performDetailedRefresh(
  options: SingleFlightRefreshOptions = {}
): Promise<RefreshSessionOutcome> {
  if (wasRecentlyRefreshed(options)) {
    return "refreshed";
  }

  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = runLockedRefreshRequest(options).finally(() => {
    activeRefreshPromise = null;
  });

  return activeRefreshPromise;
}

/**
 * Boolean wrapper around `performDetailedRefresh` for backwards compatibility.
 */
export async function performSingleFlightRefresh(
  options: SingleFlightRefreshOptions = {}
): Promise<boolean> {
  const outcome = await performDetailedRefresh(options);
  return outcome === "refreshed";
}

/**
 * Client fetch wrapper for cookie-authenticated API endpoints:
 * - Never persists tokens in `localStorage` or `sessionStorage`
 * - Injects `X-CSRF-Token` automatically on state-changing HTTP methods
 * - Automatically performs single-flight + cross-tab locked refresh on `401` and retries once
 */
export async function authenticatedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const requestStartedAt = Date.now();
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);

  if (STATE_CHANGING_METHODS.has(method)) {
    const csrfToken = await ensureCsrfToken();
    if (csrfToken && !headers.has("x-csrf-token")) {
      headers.set("x-csrf-token", csrfToken);
    }
  }

  const firstResponse = await fetch(input, {
    ...init,
    credentials: "same-origin",
    headers,
  });

  if (firstResponse.status !== 401) {
    return firstResponse;
  }

  // Attempt locked single-flight refresh rotation using HttpOnly `refresh_token`
  const outcome = await performDetailedRefresh({
    minAcceptableRefreshAt: requestStartedAt,
  });
  if (outcome !== "refreshed") {
    return firstResponse;
  }

  const retryHeaders = new Headers(init.headers);
  if (STATE_CHANGING_METHODS.has(method)) {
    const rotatedCsrf = getCsrfTokenFromCookie();
    if (rotatedCsrf) {
      retryHeaders.set("x-csrf-token", rotatedCsrf);
    }
  }

  return fetch(input, {
    ...init,
    credentials: "same-origin",
    headers: retryHeaders,
  });
}
