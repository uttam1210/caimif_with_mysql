"use client";

import React, { useEffect } from "react";
import { formatScheduleRange } from "./events.utils";
import type { ProgramDetailModalProps } from "./types";

/**
 * ProgramDetailModal Component
 *
 * Accessible modal displaying complete Event or Training details:
 * schedule dates, registration state, optional venue/location, cover photo,
 * short summary, and full description.
 */
export default function ProgramDetailModal({
  isOpen,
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
  onClose,
}: ProgramDetailModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const scheduleText = formatScheduleRange(startDate, endDate);
  const locationParts = [venue, location].filter(
    (part): part is string => Boolean(part && part.trim())
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="program-detail-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden rounded-3xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-zinc-100 pb-3 dark:border-zinc-800">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-blue-50/90 px-2.5 py-0.5 text-xs font-semibold text-[#172554] dark:bg-blue-950/60 dark:text-blue-200">
                {categoryLabel}
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isRegistrationOpen
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                }`}
              >
                {isRegistrationOpen ? "Registration Open" : "Registration Closed"}
              </span>
            </div>

            <h3
              id="program-detail-modal-title"
              className="text-lg font-bold text-zinc-900 dark:text-zinc-100 leading-snug"
            >
              {title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close program details"
            className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 text-lg font-bold p-1 rounded-lg transition-colors cursor-pointer leading-none"
          >
            ✕
          </button>
        </div>

        {/* Cover Image */}
        {imageUrl && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-slate-100 p-2 dark:border-zinc-800 dark:bg-zinc-800/70">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt={title}
              className="max-h-80 w-full object-contain rounded-xl"
            />
          </div>
        )}

        {/* Schedule & Venue Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-zinc-200/70 bg-zinc-50/80 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
          <div>
            <p className="font-semibold text-zinc-500 dark:text-zinc-400">
              Schedule
            </p>
            <p className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
              {scheduleText}
            </p>
          </div>
          {locationParts.length > 0 && (
            <div>
              <p className="font-semibold text-zinc-500 dark:text-zinc-400">
                Venue &amp; Location
              </p>
              <p className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                {locationParts.join(" · ")}
              </p>
            </div>
          )}
        </div>

        {shortDescription && (
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 leading-relaxed">
            {shortDescription}
          </p>
        )}

        <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300 whitespace-pre-line">
          {description}
        </p>
      </div>
    </div>
  );
}
