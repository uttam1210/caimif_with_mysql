"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { formatScheduleRange, truncateCardText } from "./events.utils";
import ProgramDetailModal from "./ProgramDetailModal";

const MAX_TITLE_CHARS = 48;
const MAX_SUMMARY_CHARS = 90;

interface ProgramCardShellProps {
  categoryLabel: string;
  title: string;
  shortDescription: string | null;
  description: string;
  imageUrl?: string;
  startDate: string;
  endDate: string;
  isRegistrationOpen: boolean;
  location?: string | null;
  venue?: string | null;
}

/**
 * Shared skeleton matching the visual layout of `EventCard` and `TrainingCard`.
 */
export function ProgramCardSkeleton() {
  return (
    <div className="flex h-full w-full max-w-[300px] min-h-[340px] flex-col justify-between overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900 animate-pulse">
      <div>
        <div className="bg-zinc-100 dark:bg-zinc-800/80 p-1.5">
          <div className="h-36 w-full rounded-xl bg-zinc-200/80 dark:bg-zinc-700/70" />
        </div>
        <div className="px-4 pt-3 pb-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="h-4 w-16 rounded-md bg-blue-50 dark:bg-blue-950/50" />
            <div className="h-4 w-24 rounded-full bg-emerald-50 dark:bg-emerald-950/40" />
          </div>
          <div className="space-y-1.5">
            <div className="h-4 w-4/5 rounded-md bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-4 w-3/5 rounded-md bg-zinc-200 dark:bg-zinc-800" />
          </div>
          <div className="space-y-1 pt-0.5">
            <div className="h-3 w-full rounded bg-zinc-100 dark:bg-zinc-800/70" />
            <div className="h-3 w-4/5 rounded bg-zinc-100 dark:bg-zinc-800/70" />
          </div>
        </div>
      </div>
      <div className="px-4 pb-4 pt-1">
        <div className="h-8 w-full rounded-xl bg-zinc-100 dark:bg-zinc-800" />
      </div>
    </div>
  );
}

/**
 * ProgramCardShell Component
 *
 * Shared reusable card presentation and detail-modal state used by `EventCard`
 * and `TrainingCard` to keep card design cohesive without duplicating JSX.
 */
export default function ProgramCardShell({
  categoryLabel,
  title,
  shortDescription,
  description,
  imageUrl,
  startDate,
  endDate,
  isRegistrationOpen,
  location,
  venue,
}: ProgramCardShellProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const displayTitle = truncateCardText(title, MAX_TITLE_CHARS);
  const summarySource = shortDescription?.trim() || description;
  const displaySummary = truncateCardText(summarySource, MAX_SUMMARY_CHARS);
  const scheduleText = formatScheduleRange(startDate, endDate);
  const placeLabel = [venue, location]
    .filter((item): item is string => Boolean(item && item.trim()))
    .join(", ");

  return (
    <>
      <motion.article
        whileHover={{ y: -4 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="group flex h-full w-full max-w-[300px] min-h-[340px] flex-col justify-between overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm hover:shadow-lg hover:border-blue-300/80 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-blue-700 transition-all duration-300"
      >
        <div>
          {/* Framed Cover Image */}
          <div className="bg-slate-200/65 dark:bg-zinc-800/80 p-1.5">
            <div className="relative h-36 w-full overflow-hidden rounded-xl bg-white/90 dark:bg-zinc-900">
              {imageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={imageUrl}
                  alt={title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#172554]/5 text-[#172554]/45 dark:bg-blue-950/30 dark:text-blue-300/60">
                  <svg
                    className="h-9 w-9"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </div>
              )}
            </div>
          </div>

          {/* Badges, Title, Summary & Metadata */}
          <div className="px-4 pt-3 pb-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="inline-flex items-center rounded-md bg-blue-50/90 px-2 py-0.5 text-[10px] font-semibold text-[#172554] dark:bg-blue-950/60 dark:text-blue-200">
                {categoryLabel}
              </span>

              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isRegistrationOpen
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                }`}
              >
                {isRegistrationOpen
                  ? "Registration Open"
                  : "Registration Closed"}
              </span>
            </div>

            <h3 className="text-sm sm:text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100 leading-snug break-words">
              {displayTitle}
            </h3>

            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400 break-words">
              {displaySummary}
            </p>

            <div className="pt-0.5 space-y-1 text-[11px] text-zinc-600 dark:text-zinc-400">
              <div className="flex items-center gap-1.5">
                <svg
                  className="h-3.5 w-3.5 shrink-0 text-[#172554] dark:text-blue-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <span className="font-medium truncate">{scheduleText}</span>
              </div>

              {placeLabel && (
                <div className="flex items-center gap-1.5">
                  <svg
                    className="h-3.5 w-3.5 shrink-0 text-[#172554] dark:text-blue-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  <span className="font-medium truncate">{placeLabel}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="px-4 pb-4 pt-1">
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="flex w-full items-center justify-between rounded-xl border border-zinc-200/90 bg-zinc-50/70 px-3 py-2 text-xs font-semibold text-[#172554] hover:bg-blue-50/60 hover:border-blue-200 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-blue-300 dark:hover:bg-zinc-800 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#172554]"
          >
            <span>View Details</span>
            <svg
              className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13 7l5 5m0 0l-5 5m5-5H6"
              />
            </svg>
          </button>
        </div>
      </motion.article>

      <ProgramDetailModal
        isOpen={isModalOpen}
        categoryLabel={categoryLabel}
        title={title}
        shortDescription={shortDescription}
        description={description}
        imageUrl={imageUrl}
        startDate={startDate}
        endDate={endDate}
        isRegistrationOpen={isRegistrationOpen}
        location={location}
        venue={venue}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
}
