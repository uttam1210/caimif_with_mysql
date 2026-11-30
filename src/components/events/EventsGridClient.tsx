"use client";

import React, { useMemo, useState } from "react";
import EventCard from "./EventCard";
import { EVENTS_SECTION_CONFIG } from "./events.config";
import { ProgramSectionChrome } from "./ProgramSectionLayout";
import type { EventItem, RegistrationFilter } from "./types";

interface EventsGridClientProps {
  items: EventItem[];
  loadFailed: boolean;
}

/**
 * Client grid providing live search & registration-status filtering across Event cards.
 */
export default function EventsGridClient({
  items,
  loadFailed,
}: EventsGridClientProps) {
  const [search, setSearch] = useState("");
  const [registrationFilter, setRegistrationFilter] =
    useState<RegistrationFilter>("all");

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      if (registrationFilter === "open" && !item.isRegistrationOpen) {
        return false;
      }
      if (registrationFilter === "closed" && item.isRegistrationOpen) {
        return false;
      }
      if (!query) return true;

      return (
        item.title.toLowerCase().includes(query) ||
        (item.shortDescription?.toLowerCase().includes(query) ?? false) ||
        item.description.toLowerCase().includes(query) ||
        (item.location?.toLowerCase().includes(query) ?? false) ||
        (item.venue?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [items, search, registrationFilter]);

  return (
    <ProgramSectionChrome
      sectionId={EVENTS_SECTION_CONFIG.id}
      badge={EVENTS_SECTION_CONFIG.badge}
      title={EVENTS_SECTION_CONFIG.title}
      description={EVENTS_SECTION_CONFIG.description}
      totalCount={filteredEvents.length}
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder={EVENTS_SECTION_CONFIG.searchPlaceholder}
      registrationFilter={registrationFilter}
      onFilterChange={setRegistrationFilter}
      loadFailed={loadFailed}
      emptyTitle={EVENTS_SECTION_CONFIG.emptyTitle}
      emptyDescription={
        search.trim() || registrationFilter !== "all"
          ? "No events match your current search or filter criteria."
          : EVENTS_SECTION_CONFIG.emptyDescription
      }
      isEmpty={filteredEvents.length === 0}
    >
      {filteredEvents.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </ProgramSectionChrome>
  );
}
