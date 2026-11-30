"use client";

import React from "react";
import type { BulkImportErrorDisplayItem } from "./types";

interface SpreadsheetImportResultsStepProps {
  entityLabel: string;
  summaryMessage: string;
  totalDetectedRows: number;
  importedCount: number;
  rejectedCount: number;
  duplicateCount: number;
  skippedEmptyRows: number;
  validationErrors: BulkImportErrorDisplayItem[];
  onStartNewImport: () => void;
}

/**
 * Step 5: Displays the final database import summary counts, confirmation message,
 * and detailed error report for rejected or duplicate rows.
 */
export default function SpreadsheetImportResultsStep({
  entityLabel,
  summaryMessage,
  totalDetectedRows,
  importedCount,
  rejectedCount,
  duplicateCount,
  skippedEmptyRows,
  validationErrors,
  onStartNewImport,
}: SpreadsheetImportResultsStepProps) {
  const hasImports = importedCount > 0;

  return (
    <div className="space-y-6 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      {/* Status Banner */}
      <div
        role="status"
        className={`rounded-xl border px-4 py-3.5 text-sm font-semibold ${
          hasImports
            ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
            : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200"
        }`}
      >
        {summaryMessage}
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-[11px] font-medium text-zinc-500">Total Detected</p>
          <p className="mt-1 text-xl font-extrabold text-zinc-900 dark:text-zinc-100">
            {totalDetectedRows}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
          <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">Imported</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
            {importedCount}
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/50 dark:bg-rose-950/30">
          <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">Failed / Rejected</p>
          <p className="mt-1 text-xl font-extrabold text-rose-700 dark:text-rose-300">
            {rejectedCount}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
          <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">Duplicates Skipped</p>
          <p className="mt-1 text-xl font-extrabold text-amber-800 dark:text-amber-300">
            {duplicateCount}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-[11px] font-medium text-zinc-500">Skipped Empty</p>
          <p className="mt-1 text-xl font-extrabold text-zinc-900 dark:text-zinc-100">
            {skippedEmptyRows}
          </p>
        </div>
      </div>

      {/* Failed / Rejected Rows Inspection */}
      {validationErrors.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
            Rejected &amp; Duplicate Records Detail ({validationErrors.length} issues)
          </h3>
          <div className="max-h-72 overflow-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-zinc-50 text-[11px] font-bold uppercase text-zinc-600 dark:bg-zinc-950 dark:text-zinc-400">
                <tr>
                  <th className="px-3.5 py-2.5">Excel Row #</th>
                  <th className="px-3.5 py-2.5">Column Name</th>
                  <th className="px-3.5 py-2.5">{entityLabel} Attribute</th>
                  <th className="px-3.5 py-2.5">Invalid Value</th>
                  <th className="px-3.5 py-2.5">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
                {validationErrors.map((err, index) => (
                  <tr key={`${err.rowNumber}-${err.attributeName}-${index}`}>
                    <td className="px-3.5 py-2 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                      {err.rowNumber}
                    </td>
                    <td className="px-3.5 py-2 text-zinc-700 dark:text-zinc-300">
                      {err.columnName || "—"}
                    </td>
                    <td className="px-3.5 py-2 font-mono text-zinc-700 dark:text-zinc-300">
                      {err.attributeName || "—"}
                    </td>
                    <td className="max-w-[160px] truncate px-3.5 py-2 font-mono text-rose-700 dark:text-rose-300">
                      {err.invalidValue || "(empty)"}
                    </td>
                    <td className="px-3.5 py-2 text-rose-700 dark:text-rose-300">
                      {err.reason}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onStartNewImport}
          className="rounded-xl bg-[#172554] px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1e3a8a] cursor-pointer"
        >
          Import Another File
        </button>
      </div>
    </div>
  );
}
