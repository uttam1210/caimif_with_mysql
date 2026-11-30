"use client";

import React from "react";
import ProgramCardShell, { ProgramCardSkeleton } from "./ProgramCardShell";
import type { EventCardProps } from "./types";

export { ProgramCardSkeleton as EventCardSkeleton };

/**
 * EventCard Component
 *
 * Reusable card synchronized with `prisma/models/events.prisma` (`title`,
 * `shortDescription`, `description`, `imageUrl`, `startDate`, `endDate`,
 * `location`, `venue`, `isRegistrationOpen`).
 */
export default function EventCard({ event }: EventCardProps) {
  return (
    <ProgramCardShell
      categoryLabel="Event"
      title={event.title}
      shortDescription={event.shortDescription}
      description={event.description}
      imageUrl={event.imageUrl}
      startDate={event.startDate}
      endDate={event.endDate}
      isRegistrationOpen={event.isRegistrationOpen}
      location={event.location}
      venue={event.venue}
    />
  );
}
