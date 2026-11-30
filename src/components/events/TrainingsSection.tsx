import React, { Suspense } from "react";
import { TRAINING_SECTION_CONFIG } from "./events.config";
import { getAllTrainings } from "./events.data";
import { ProgramSectionSkeleton } from "./ProgramSectionLayout";
import TrainingsGridClient from "./TrainingsGridClient";

async function TrainingsContent() {
  const { items, loadFailed } = await getAllTrainings();
  return <TrainingsGridClient items={items} loadFailed={loadFailed} />;
}

/**
 * TrainingsSection Component
 *
 * Server component loading `Training` records from `training.prisma` inside `<Suspense>`
 * and rendering the filterable grid of `TrainingCard` components.
 */
export default function TrainingsSection() {
  return (
    <Suspense
      fallback={
        <ProgramSectionSkeleton
          sectionId={TRAINING_SECTION_CONFIG.id}
          badge={TRAINING_SECTION_CONFIG.badge}
          title={TRAINING_SECTION_CONFIG.title}
          description={TRAINING_SECTION_CONFIG.description}
        />
      }
    >
      <TrainingsContent />
    </Suspense>
  );
}
