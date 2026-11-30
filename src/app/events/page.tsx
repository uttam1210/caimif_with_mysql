import React from "react";
import EventsHeroHeader from "@/components/events/EventsHeroHeader";
import EventsSection from "@/components/events/EventsSection";
import TrainingsSection from "@/components/events/TrainingsSection";

/**
 * Events Page Component (`/events`)
 *
 * Thin route orchestrator composing the Hero banner and two separate database-backed
 * card sections (`EventsSection` synced with `events.prisma` and `TrainingsSection`
 * synced with `training.prisma`) from `src/components/events/`.
 */
export default function EventsPage() {
  return (
    <div className="flex flex-col min-h-screen py-12 bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <EventsHeroHeader />
        <EventsSection />
        <TrainingsSection />
      </div>
    </div>
  );
}
