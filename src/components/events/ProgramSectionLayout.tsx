"use client";

import React from "react";
import { ProgramCardSkeleton } from "./ProgramCardShell";
import type { RegistrationFilter } from "./types";

interface ProgramSectionHeaderProps {
  sectionId: string;
  badge: string;
  title: string;
  description: string;
  totalCount: number;
  search?: string;
  onSearchChange?: (next: string) => void;
  searchPlaceholder?: string;
  registrationFilter?: RegistrationFilter;
  onFilterChange?: (next: RegistrationFilter) => void;
  loadFailed?: boolean;
}

const FILTER_OPTIONS: Array<{ id: RegistrationFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "open", label: "Registration Open" },
  { id: "closed", label: "Closed" },
];

/**
 * Reusable section header with count pill, search bar, and registration filter pills
 * shared across the Events and Training sections.
 */
export function ProgramSectionChrome({
  sectionId,
  badge,
  title,
  description,
  totalCount,
  search,
  onSearchChange,
  searchPlaceholder,
  registrationFilter,
  onFilterChange,
  loadFailed = false,
  emptyTitle,
  emptyDescription,
  isEmpty,
  children,
}: ProgramSectionHeaderProps & {
  emptyTitle: string;
  emptyDescription: string;
  isEmpty: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      id={sectionId}
      aria-labelledby={`${sectionId}-heading`}
      className="mt-14 scroll-mt-24 space-y-6"
    >
      {/* Section Heading & Controls */}
      <div className="flex flex-col gap-4 border-b border-zinc-200/80 pb-5 dark:border-zinc-800 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-block rounded-full bg-blue-100 px-3 py-0.5 text-[11px] font-semibold text-[#172554] dark:bg-blue-950 dark:text-blue-300">
              {badge}
            </span>
            <span className="inline-block rounded-full bg-zinc-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {totalCount} {totalCount === 1 ? "item" : "items"}
            </span>
          </div>
          <h2
            id={`${sectionId}-heading`}
            className="mt-2 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50"
          >
            {title}
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {description}
          </p>
        </div>

        {/* Search & Filter Controls */}
        {(onSearchChange || onFilterChange) && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            {onSearchChange && search !== undefined && (
              <div className="relative">
                <input
                  type="search"
                  value={search}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder ?? "Search..."}
                  aria-label={searchPlaceholder ?? `Search ${title}`}
                  className="w-full sm:w-64 rounded-xl border border-zinc-200 bg-white pl-9 pr-3.5 py-2 text-xs font-medium text-zinc-800 placeholder:text-zinc-400 shadow-xs focus:border-[#172554] focus:outline-hidden dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
                  />
                </svg>
              </div>
            )}

            {onFilterChange && registrationFilter && (
              <div
                role="group"
                aria-label={`${title} registration filter`}
                className="inline-flex rounded-xl border border-zinc-200 bg-white p-1 shadow-xs dark:border-zinc-700 dark:bg-zinc-900"
              >
                {FILTER_OPTIONS.map((option) => {
                  const active = registrationFilter === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onFilterChange(option.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? "bg-[#172554] text-white dark:bg-blue-600"
                          : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Load Warning Banner */}
      {loadFailed && (
        <div
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200"
        >
          Unable to retrieve the latest {title.toLowerCase()} records right now. Please refresh shortly.
        </div>
      )}

      {/* Cards Grid or Empty State */}
      {isEmpty ? (
        <div className="rounded-3xl border border-dashed border-zinc-300 bg-white/80 p-10 text-center dark:border-zinc-700 dark:bg-zinc-900/60">
          <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
            {emptyTitle}
          </h3>
          <p className="mt-1.5 text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
            {emptyDescription}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 justify-items-center sm:justify-items-stretch">
          {children}
        </div>
      )}
    </section>
  );
}

/**
 * Loading skeleton matching `ProgramSectionChrome` for `<Suspense>` fallbacks.
 */
export function ProgramSectionSkeleton({
  sectionId,
  badge,
  title,
  description,
}: {
  sectionId: string;
  badge: string;
  title: string;
  description: string;
}) {
  return (
    <section id={sectionId} className="mt-14 space-y-6">
      <div className="border-b border-zinc-200/80 pb-5 dark:border-zinc-800">
        <span className="inline-block rounded-full bg-blue-100 px-3 py-0.5 text-[11px] font-semibold text-[#172554] dark:bg-blue-950 dark:text-blue-300">
          {badge}
        </span>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          {title}
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {description}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 justify-items-center sm:justify-items-stretch">
        <ProgramCardSkeleton />
        <ProgramCardSkeleton />
        <ProgramCardSkeleton />
        <ProgramCardSkeleton />
      </div>
    </section>
  );
}
