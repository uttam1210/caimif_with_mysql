"use client";

import React, { useEffect, useRef, useState } from "react";

interface ShareProfileButtonProps {
  memberName: string;
  profilePath: string;
  designation?: string | null;
  showLabel?: boolean;
}

/**
 * ShareProfileButton Component
 *
 * Shares the member profile URL via the Web Share API when supported,
 * falling back to clipboard copy with transient confirmation feedback.
 */
export default function ShareProfileButton({
  memberName,
  profilePath,
  designation,
  showLabel = false,
}: ShareProfileButtonProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleShare = async () => {
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${profilePath}`
        : profilePath;

    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: memberName,
          text: designation ?? `${memberName} — CAIMIF Team`,
          url: shareUrl,
        });
        return;
      }

      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        if (copyTimerRef.current) {
          clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      // Ignore cancelled native share sheets
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5">
      {copied && (
        <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
          Copied
        </span>
      )}
      <button
        type="button"
        onClick={handleShare}
        aria-label={`Share ${memberName}'s profile`}
        title="Share profile link"
        className={`inline-flex items-center justify-center rounded-full border border-blue-100 bg-blue-50/70 text-[#1d4ed8] transition-colors hover:bg-blue-100 dark:border-blue-900/50 dark:bg-blue-950/60 dark:text-blue-300 cursor-pointer ${
          showLabel ? "gap-1.5 px-3.5 py-2 text-xs font-semibold" : "h-9 w-9"
        }`}
      >
        <svg
          className="h-4 w-4 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
          />
        </svg>
        {showLabel && <span>{copied ? "Copied!" : "Share"}</span>}
      </button>
    </div>
  );
}
