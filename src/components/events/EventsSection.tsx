import React, { Suspense } from "react";
import { EVENTS_SECTION_CONFIG } from "./events.config";
import { getAllEvents } from "./events.data";
import EventsGridClient from "./EventsGridClient";
import { ProgramSectionSkeleton } from "./ProgramSectionLayout";

async function EventsContent() {
  const { items, loadFailed } = await getAllEvents();
  return <EventsGridClient items={items} loadFailed={loadFailed} />;
}

/**
 * EventsSection Component
 *
 * Server component loading `Event` records from `events.prisma` inside `<Suspense>`
 * and rendering the filterable grid of `EventCard` components.
 */
export default function EventsSection() {
  return (
    <Suspense
      fallback={
        <ProgramSectionSkeleton
          sectionId={EVENTS_SECTION_CONFIG.id}
          badge={EVENTS_SECTION_CONFIG.badge}
          title={EVENTS_SECTION_CONFIG.title}
          description={EVENTS_SECTION_CONFIG.description}
        />
      }
    >
      <EventsContent />
    </Suspense>
  );
}
