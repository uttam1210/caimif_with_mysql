/**
 * Client-safe formatting helpers for `/events` cards and detail modals.
 * Kept separate from server-only `events.data.ts` so client bundles never import Prisma/Multer/S3 modules.
 */

/**
 * Formats an ISO start/end date range into a clean, readable calendar display.
 */
export function formatScheduleRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);

  if (Number.isNaN(start.getTime())) {
    return "Date to be announced";
  }

  const formatter = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  if (Number.isNaN(end.getTime())) {
    return formatter.format(start);
  }

  const sameDay =
    start.getUTCFullYear() === end.getUTCFullYear() &&
    start.getUTCMonth() === end.getUTCMonth() &&
    start.getUTCDate() === end.getUTCDate();

  return sameDay
    ? formatter.format(start)
    : `${formatter.format(start)} – ${formatter.format(end)}`;
}

/**
 * Truncates long descriptions cleanly without breaking layout proportions on cards.
 */
export function truncateCardText(value: string, maxLength: number): string {
  const normalized = value.trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  const limit = Math.max(0, maxLength - 3);
  return `${normalized.slice(0, limit).trimEnd()}...`;
}
