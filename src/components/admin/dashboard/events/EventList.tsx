"use client";

import React from "react";
import SearchBar from "@/components/common/SearchBar";
import type { EventListProps } from "./types";

function formatDateDisplay(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * EventList Component
 *
 * Displays a searchable, paginated table of CAIMIF Events
 * fetched from `/api/events`, with Edit and Delete action controls per record.
 */
export default function EventList({
  events,
  pagination,
  search,
  isLoading,
  loadError = null,
  canManageRecords = true,
  onSearchChange,
  onPageChange,
  onEdit,
  onDelete,
}: EventListProps) {
  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden shadow-xs">
      {/* Table Header & Search Bar */}
      <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Scheduled Events
          </h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            {pagination.total} total event{pagination.total === 1 ? "" : "s"}
          </p>
        </div>

        <SearchBar
          value={search}
          onChange={onSearchChange}
          placeholder="Search event title, description, location, venue..."
          ariaLabel="Search events"
        />
      </div>

      {/* Loading Skeleton */}
      {isLoading && events.length === 0 ? (
        <div className="p-6 space-y-3 animate-pulse">
          <div className="h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800" />
        </div>
      ) : events.length === 0 ? (
        /* Empty / Error State */
        <div className="p-12 text-center space-y-2">
          <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
            {loadError
              ? "Unable to load events from the server."
              : search.trim()
                ? `No events matched "${search.trim()}".`
                : "No events registered yet."}
          </p>
          {search.trim() && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="rounded-xl border border-zinc-200 px-3.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Clear Search
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-800/50 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider dark:text-zinc-400">
                <tr>
                  <th className="px-5 py-3.5 w-16">ID</th>
                  <th className="px-5 py-3.5 w-64">Event</th>
                  <th className="px-5 py-3.5">Description</th>
                  <th className="px-5 py-3.5 w-48">Location &amp; Venue</th>
                  <th className="px-5 py-3.5 w-52">Schedule</th>
                  <th className="px-5 py-3.5 w-32">Registration</th>
                  {canManageRecords && (
                    <th className="px-5 py-3.5 text-right w-40">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {events.map((event) => (
                  <tr
                    key={event.id}
                    className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    {/* ID */}
                    <td className="px-5 py-4 align-top">
                      <span className="font-mono text-xs font-bold text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded-md">
                        #{event.id}
                      </span>
                    </td>

                    {/* Cover Image + Title + Short Description */}
                    <td className="px-5 py-4 align-top">
                      <div className="flex items-start gap-3">
                        {event.imageUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={event.imageUrl}
                            alt={event.title}
                            className="h-10 w-10 rounded-lg object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-[#172554] dark:bg-blue-950/60 dark:text-blue-300 text-xs font-bold shrink-0">
                            {event.title.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100 block leading-snug">
                            {event.title}
                          </span>
                          {event.shortDescription && (
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                              {event.shortDescription}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Description */}
                    <td className="px-5 py-4 align-top">
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {event.description.length > 150
                          ? `${event.description.slice(0, 150)}...`
                          : event.description}
                      </p>
                    </td>

                    {/* Location & Venue */}
                    <td className="px-5 py-4 align-top space-y-1 text-xs text-zinc-600 dark:text-zinc-300">
                      {event.location || event.venue ? (
                        <>
                          {event.location && (
                            <div>
                              <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                                Location:
                              </span>{" "}
                              {event.location}
                            </div>
                          )}
                          {event.venue && (
                            <div>
                              <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                                Venue:
                              </span>{" "}
                              {event.venue}
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-[11px] text-zinc-400">—</span>
                      )}
                    </td>

                    {/* Start & End Dates */}
                    <td className="px-5 py-4 align-top space-y-1 text-xs text-zinc-600 dark:text-zinc-300">
                      <div>
                        <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                          Start:
                        </span>{" "}
                        {formatDateDisplay(event.startDate)}
                      </div>
                      <div>
                        <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                          End:
                        </span>{" "}
                        {formatDateDisplay(event.endDate)}
                      </div>
                    </td>

                    {/* Registration Status */}
                    <td className="px-5 py-4 align-top">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          event.isRegistrationOpen
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900/50"
                            : "bg-zinc-100 text-zinc-600 border border-zinc-200/70 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700"
                        }`}
                      >
                        {event.isRegistrationOpen ? "Open" : "Closed"}
                      </span>
                    </td>

                    {/* Actions: Edit and Delete buttons (Security Admin only) */}
                    {canManageRecords && (
                      <td className="px-5 py-4 align-top text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onEdit(event)}
                            className="rounded-lg border border-blue-200/60 bg-blue-50/60 dark:border-blue-900/50 dark:bg-blue-950/40 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(event)}
                            className="rounded-lg border border-red-200 bg-red-50/60 dark:border-red-900/50 dark:bg-red-950/40 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {pagination.totalPages > 1 && (
            <div className="px-6 py-3.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1 || isLoading}
                  onClick={() => onPageChange(pagination.page - 1)}
                  className="rounded-lg border border-zinc-200 px-3 py-1.5 font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages || isLoading}
                  onClick={() => onPageChange(pagination.page + 1)}
                  className="rounded-lg border border-zinc-200 px-3 py-1.5 font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
