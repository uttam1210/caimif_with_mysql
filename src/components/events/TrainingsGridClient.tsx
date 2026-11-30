"use client";

import React, { useMemo, useState } from "react";
import { TRAINING_SECTION_CONFIG } from "./events.config";
import { ProgramSectionChrome } from "./ProgramSectionLayout";
import TrainingCard from "./TrainingCard";
import type { RegistrationFilter, TrainingItem } from "./types";

interface TrainingsGridClientProps {
  items: TrainingItem[];
  loadFailed: boolean;
}

/**
 * Client grid providing live search & registration-status filtering across Training cards.
 */
export default function TrainingsGridClient({
  items,
  loadFailed,
}: TrainingsGridClientProps) {
  const [search, setSearch] = useState("");
  const [registrationFilter, setRegistrationFilter] =
    useState<RegistrationFilter>("all");

  const filteredTrainings = useMemo(() => {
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
        item.description.toLowerCase().includes(query)
      );
    });
  }, [items, search, registrationFilter]);

  return (
    <ProgramSectionChrome
      sectionId={TRAINING_SECTION_CONFIG.id}
      badge={TRAINING_SECTION_CONFIG.badge}
      title={TRAINING_SECTION_CONFIG.title}
      description={TRAINING_SECTION_CONFIG.description}
      totalCount={filteredTrainings.length}
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder={TRAINING_SECTION_CONFIG.searchPlaceholder}
      registrationFilter={registrationFilter}
      onFilterChange={setRegistrationFilter}
      loadFailed={loadFailed}
      emptyTitle={TRAINING_SECTION_CONFIG.emptyTitle}
      emptyDescription={
        search.trim() || registrationFilter !== "all"
          ? "No training programs match your current search or filter criteria."
          : TRAINING_SECTION_CONFIG.emptyDescription
      }
      isEmpty={filteredTrainings.length === 0}
    >
      {filteredTrainings.map((training) => (
        <TrainingCard key={training.id} training={training} />
      ))}
    </ProgramSectionChrome>
  );
}
