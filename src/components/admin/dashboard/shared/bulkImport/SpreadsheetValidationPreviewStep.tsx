"use client";

import React from "react";
import type {
  BulkImportErrorDisplayItem,
  BulkImportPreviewColumn,
  BulkImportPreviewRowDisplay,
} from "./types";

interface SpreadsheetValidationPreviewStepProps {
  entityLabel: string;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
  validationErrors: BulkImportErrorDisplayItem[];
  rowsPreview: BulkImportPreviewRowDisplay[];
  previewColumns: BulkImportPreviewColumn[];
  isImporting: boolean;
  errorMsg: string | null;
  onBackToMapping: () => void;
  onExecuteImport: () => Promise<void> | void;
}

/**
 * Steps 3 & 4: Displays parsed records alongside server-side row validation statuses
 * and full validation error details before triggering atomic database insertion.
 */
export default function SpreadsheetValidationPreviewStep({
  entityLabel,
  totalDetectedRows,
  skippedEmptyRows,
  validCount,
  rejectedCount,
  duplicateCount,
  validationErrors,
  rowsPreview,
  previewColumns,
  isImporting,
  errorMsg,
  onBackToMapping,
  onExecuteImport,
}: SpreadsheetValidationPreviewStepProps) {
  return (
    <div className="space-y-6 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
        <div>
          <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
            Validation Preview &amp; Pre-Import Check
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Every row was validated against the Prisma {entityLabel} schema and duplicate rules. Only valid records will be inserted.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToMapping}
          disabled={isImporting}
          className="rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
        >
          Back to Mapping
        </button>
      </div>

      {/* Validation Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-[11px] font-medium text-zinc-500">Total Rows</p>
          <p className="mt-1 text-lg font-extrabold text-zinc-900 dark:text-zinc-100">
            {totalDetectedRows}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
          <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">Valid</p>
          <p className="mt-1 text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
            {validCount}
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 dark:border-rose-900/50 dark:bg-rose-950/30">
          <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">Invalid</p>
          <p className="mt-1 text-lg font-extrabold text-rose-700 dark:text-rose-300">
            {rejectedCount}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/30">
          <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">Duplicates</p>
          <p className="mt-1 text-lg font-extrabold text-amber-800 dark:text-amber-300">
            {duplicateCount}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-[11px] font-medium text-zinc-500">Empty Skipped</p>
          <p className="mt-1 text-lg font-extrabold text-zinc-900 dark:text-zinc-100">
            {skippedEmptyRows}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Validation Error Report */}
      {validationErrors.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
            Validation Error Report ({validationErrors.length})
          </h3>
          <div className="max-h-60 overflow-auto rounded-xl border border-rose-200 dark:border-rose-900/50">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-rose-50 text-[11px] font-bold uppercase text-rose-800 dark:bg-rose-950/80 dark:text-rose-200">
                <tr>
                  <th className="px-3.5 py-2.5">Excel Row #</th>
                  <th className="px-3.5 py-2.5">Column Name</th>
                  <th className="px-3.5 py-2.5">{entityLabel} Attribute</th>
                  <th className="px-3.5 py-2.5">Invalid Value</th>
                  <th className="px-3.5 py-2.5">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100 bg-white dark:divide-rose-900/30 dark:bg-zinc-900">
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

      {/* Parsed Rows Preview Table */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
          Parsed Records Preview ({rowsPreview.length} rows)
        </h3>
        <div className="max-h-72 overflow-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 border-b border-zinc-200 bg-zinc-50 text-[11px] font-bold uppercase text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
              <tr>
                <th className="px-3.5 py-2.5">Row #</th>
                <th className="px-3.5 py-2.5">Validation</th>
                {previewColumns.map((col) => (
                  <th key={col.key} className="px-3.5 py-2.5">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
              {rowsPreview.map((row) => (
                <tr key={row.rowNumber}>
                  <td className="px-3.5 py-2.5 font-mono font-semibold text-zinc-700 dark:text-zinc-300">
                    {row.rowNumber}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {row.status === "VALID" ? (
                      <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        Valid
                      </span>
                    ) : row.status === "DUPLICATE" ? (
                      <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Duplicate
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                        Invalid ({row.errorsCount})
                      </span>
                    )}
                  </td>
                  {previewColumns.map((col) => {
                    const cellVal = row.values[col.key];
                    return (
                      <td
                        key={col.key}
                        className={`max-w-[220px] truncate px-3.5 py-2.5 ${
                          col.mono
                            ? "font-mono text-zinc-600 dark:text-zinc-300"
                            : "font-medium text-zinc-800 dark:text-zinc-200"
                        }`}
                      >
                        {cellVal === null || cellVal === undefined || cellVal === ""
                          ? "—"
                          : String(cellVal)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Step 4 Import Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {validCount > 0
            ? `${validCount} valid record${validCount === 1 ? "" : "s"} ready for atomic database insertion.`
            : "No valid records available to import. Review errors or re-map columns."}
        </p>

        <button
          type="button"
          disabled={isImporting}
          onClick={() => void onExecuteImport()}
          className="rounded-xl bg-[#172554] px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1e3a8a] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {isImporting
            ? "Importing Records..."
            : `Import ${validCount} Valid Record${validCount === 1 ? "" : "s"}`}
        </button>
      </div>
    </div>
  );
}
