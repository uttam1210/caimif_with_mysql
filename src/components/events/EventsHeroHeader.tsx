import React from "react";
import {
  EVENTS_PAGE_HEADER,
  EVENTS_SECTION_CONFIG,
  TRAINING_SECTION_CONFIG,
} from "./events.config";

/**
 * EventsHeroHeader Component
 *
 * Centered hero banner for `/events` with quick anchor links to both
 * the Events section and the Training Programs section.
 */
export default function EventsHeroHeader() {
  return (
    <div className="text-center max-w-3xl mx-auto">
      <span className="inline-block rounded-full bg-blue-100 px-3.5 py-1 text-xs font-semibold text-[#172554] dark:bg-blue-950 dark:text-blue-300">
        {EVENTS_PAGE_HEADER.badge}
      </span>
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
        {EVENTS_PAGE_HEADER.title}
      </h1>
      <p className="mt-4 text-sm sm:text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
        {EVENTS_PAGE_HEADER.subtitle}
      </p>

      {/* Section Quick-Jump Pills */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <a
          href={`#${EVENTS_SECTION_CONFIG.id}`}
          className="inline-flex items-center gap-2 rounded-full border border-[#172554]/15 bg-white px-4 py-2 text-xs font-semibold text-[#172554] shadow-xs transition-colors hover:bg-blue-50/70 dark:border-zinc-700 dark:bg-zinc-900 dark:text-blue-300 dark:hover:bg-zinc-800"
        >
          {EVENTS_SECTION_CONFIG.title}
        </a>
        <a
          href={`#${TRAINING_SECTION_CONFIG.id}`}
          className="inline-flex items-center gap-2 rounded-full border border-[#172554]/15 bg-white px-4 py-2 text-xs font-semibold text-[#172554] shadow-xs transition-colors hover:bg-blue-50/70 dark:border-zinc-700 dark:bg-zinc-900 dark:text-blue-300 dark:hover:bg-zinc-800"
        >
          {TRAINING_SECTION_CONFIG.title}
        </a>
      </div>
    </div>
  );
}
