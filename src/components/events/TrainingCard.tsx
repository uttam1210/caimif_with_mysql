"use client";

import React from "react";
import ProgramCardShell, { ProgramCardSkeleton } from "./ProgramCardShell";
import type { TrainingCardProps } from "./types";

export { ProgramCardSkeleton as TrainingCardSkeleton };

/**
 * TrainingCard Component
 *
 * Reusable card synchronized with `prisma/models/training.prisma` (`title`,
 * `shortDescription`, `description`, `imageUrl`, `startDate`, `endDate`,
 * `isRegistrationOpen`).
 */
export default function TrainingCard({ training }: TrainingCardProps) {
  return (
    <ProgramCardShell
      categoryLabel="Training"
      title={training.title}
      shortDescription={training.shortDescription}
      description={training.description}
      imageUrl={training.imageUrl}
      startDate={training.startDate}
      endDate={training.endDate}
      isRegistrationOpen={training.isRegistrationOpen}
    />
  );
}
