"use client";

import React from "react";
import type { BulkImportStep } from "./types";

interface BulkImportStepIndicatorProps {
  currentStep: BulkImportStep;
}

const STEPS: Array<{ id: BulkImportStep; number: number; label: string }> = [
  { id: "upload", number: 1, label: "Upload" },
  { id: "mapping", number: 2, label: "Column Mapping" },
  { id: "preview", number: 3, label: "Validation Preview" },
  { id: "importing", number: 4, label: "Import" },
  { id: "results", number: 5, label: "Results" },
];

/**
 * Displays the 5 sequential stages of the Bulk Import workflow.
 */
export default function BulkImportStepIndicator({
  currentStep,
}: BulkImportStepIndicatorProps) {
  const currentIndex = STEPS.findIndex((step) => step.id === currentStep);

  return (
    <nav
      aria-label="Bulk import workflow steps"
      className="rounded-2xl border border-zinc-200/80 bg-white px-4 py-3.5 dark:border-zinc-800 dark:bg-zinc-900 shadow-xs"
    >
      <ol className="flex flex-wrap items-center justify-between gap-2">
        {STEPS.map((step, index) => {
          const isCompleted =
            index < currentIndex ||
            (currentStep === "results" && index === STEPS.length - 1);
          const isCurrent = step.id === currentStep;

          return (
            <li key={step.id} className="flex items-center gap-2">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition-colors ${
                  isCurrent
                    ? "bg-[#172554] text-white dark:bg-blue-600"
                    : isCompleted
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                }`}
              >
                {isCompleted && !isCurrent ? "✓" : step.number}
              </span>
              <span
                className={`text-xs font-semibold ${
                  isCurrent
                    ? "text-[#172554] dark:text-blue-300"
                    : isCompleted
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-zinc-500 dark:text-zinc-400"
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
