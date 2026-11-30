"use client";

import { useEffect } from "react";
import {
  getLastRefreshSuccessAt,
  performDetailedRefresh,
  subscribeToSessionEnded,
} from "@/lib/api/authFetch";

const PROACTIVE_REFRESH_INTERVAL_MS = 3.5 * 60 * 1000; // 3m 30s (well before 5m TTL)
const HEARTBEAT_CHECK_INTERVAL_MS = 30 * 1000; // 30s heartbeat resilient to browser timer throttling
const UNKNOWN_AGE_INITIAL_REFRESH_MS = 60 * 1000; // Anchor unknown post-reload token age within 60s

interface UseAdminSessionKeepAliveOptions {
  enabled: boolean;
  onSessionExpired: () => void;
}

/**
 * Custom hook keeping the 5-minute HttpOnly `access_token` silently warm while the user
 * remains in the Admin Dashboard:
 * - Proactively refreshes every ~3.5 minutes using single-flight + cross-tab Web Locks
 * - Immediately checks/refreshes on tab `visibilitychange` or `focus` after idle periods
 * - Redirects cleanly only when `/api/auth/refresh` returns explicit auth revocation (`401`/`403`)
 *   or when another tab signs out, never on transient network errors
 */
export function useAdminSessionKeepAlive({
  enabled,
  onSessionExpired,
}: UseAdminSessionKeepAliveOptions): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    let isCancelled = false;
    const mountedAt = Date.now();

    const maybeRefreshSession = async () => {
      if (isCancelled) return;

      const lastRefreshAt = getLastRefreshSuccessAt();
      const elapsed =
        lastRefreshAt > 0
          ? Date.now() - lastRefreshAt
          : Date.now() - mountedAt;
      const threshold =
        lastRefreshAt > 0
          ? PROACTIVE_REFRESH_INTERVAL_MS
          : UNKNOWN_AGE_INITIAL_REFRESH_MS;

      if (elapsed < threshold) {
        return;
      }

      const outcome = await performDetailedRefresh({
        reuseRecentMs: 120_000,
      });

      if (!isCancelled && outcome === "auth_invalid") {
        onSessionExpired();
      }
    };

    const intervalId = window.setInterval(() => {
      void maybeRefreshSession();
    }, HEARTBEAT_CHECK_INTERVAL_MS);

    const handleResume = () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }
      void maybeRefreshSession();
    };

    window.addEventListener("focus", handleResume);
    document.addEventListener("visibilitychange", handleResume);

    const unsubscribeEnded = subscribeToSessionEnded(() => {
      if (!isCancelled) {
        onSessionExpired();
      }
    });

    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleResume);
      document.removeEventListener("visibilitychange", handleResume);
      unsubscribeEnded();
    };
  }, [enabled, onSessionExpired]);
}
