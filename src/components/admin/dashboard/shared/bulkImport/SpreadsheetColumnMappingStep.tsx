"use client";

import React from "react";
import type { ExcelColumnInfo, SpreadsheetAttributeMeta } from "./types";

interface SpreadsheetColumnMappingStepProps {
  entityLabel: string;
  fileName: string;
  sheetName: string;
  totalDetectedRows: number;
  skippedEmptyRows: number;
  columns: ExcelColumnInfo[];
  attributes: SpreadsheetAttributeMeta[];
  suggestedMappings: Record<string, string>;
  sampleRows: Array<{
    rowNumber: number;
    values: Record<string, string>;
  }>;
  mappings: Record<string, string>;
  isValidating: boolean;
  errorMsg: string | null;
  onChangeMapping: (columnKey: string, targetAttribute: string) => void;
  onBackToUpload: () => void;
  onProceedToPreview: () => Promise<void> | void;
}

/**
 * Step 2: Maps extracted Excel columns to authoritative Prisma model attributes
 * using dropdowns pre-populated with case-insensitive backend suggestions.
 */
export default function SpreadsheetColumnMappingStep({
  entityLabel,
  fileName,
  sheetName,
  totalDetectedRows,
  skippedEmptyRows,
  columns,
  attributes,
  suggestedMappings,
  sampleRows,
  mappings,
  isValidating,
  errorMsg,
  onChangeMapping,
  onBackToUpload,
  onProceedToPreview,
}: SpreadsheetColumnMappingStepProps) {
  const attributeByName = new Map(attributes.map((attr) => [attr.name, attr]));

  // Track attribute counts to prevent multiple Excel columns mapping to the same attribute
  const attrUsageCounts = new Map<string, number>();
  for (const attr of Object.values(mappings)) {
    if (!attr) continue;
    attrUsageCounts.set(attr, (attrUsageCounts.get(attr) ?? 0) + 1);
  }

  const mappedAttributesSet = new Set(
    Object.values(mappings).filter((val) => Boolean(val))
  );

  const missingRequiredAttributes = attributes.filter(
    (attr) => attr.required && !mappedAttributesSet.has(attr.name)
  );

  const hasDuplicateAttributeMapping = Array.from(attrUsageCounts.values()).some(
    (count) => count > 1
  );

  const hasMappedDuplicateExcelHeader = columns.some(
    (col) => col.isDuplicateHeader && Boolean(mappings[col.key])
  );

  const canProceed =
    missingRequiredAttributes.length === 0 &&
    !hasDuplicateAttributeMapping &&
    !hasMappedDuplicateExcelHeader &&
    !isValidating;

  const firstSampleValues = sampleRows[0]?.values ?? {};

  return (
    <div className="space-y-5 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      {/* Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
        <div>
          <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
            Map Excel Columns to {entityLabel} Attributes
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            File: <span className="font-semibold text-zinc-700 dark:text-zinc-200">{fileName}</span> · Sheet: <span className="font-semibold">{sheetName}</span> · {totalDetectedRows} data row{totalDetectedRows === 1 ? "" : "s"} ({skippedEmptyRows} empty skipped)
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToUpload}
          disabled={isValidating}
          className="rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
        >
          Change File
        </button>
      </div>

      {/* Missing Required Fields Alert */}
      {missingRequiredAttributes.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200"
        >
          Missing mandatory {entityLabel} mapping:{" "}
          <span className="font-bold">
            {missingRequiredAttributes.map((attr) => attr.label).join(", ")}
          </span>
          . Map all mandatory fields to proceed.
        </div>
      )}

      {(hasDuplicateAttributeMapping || hasMappedDuplicateExcelHeader) && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {hasDuplicateAttributeMapping
            ? `Each ${entityLabel} attribute can only be mapped to a single Excel column.`
            : "A duplicate Excel column header is currently mapped. Unmap duplicate headers before continuing."}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Column Mapping Table */}
      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
              <th className="px-4 py-3">Excel Column</th>
              <th className="px-4 py-3">Sample Value</th>
              <th className="px-4 py-3">{entityLabel} Attribute</th>
              <th className="px-4 py-3">Mapping Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {columns.map((column) => {
              const selectedAttr = mappings[column.key] ?? "";
              const attrMeta = selectedAttr
                ? attributeByName.get(selectedAttr)
                : undefined;
              const isAutoSuggested =
                Boolean(selectedAttr) &&
                suggestedMappings[column.key] === selectedAttr;
              const isDuplicateAttr =
                Boolean(selectedAttr) &&
                (attrUsageCounts.get(selectedAttr) ?? 0) > 1;
              const isInvalidMapping =
                isDuplicateAttr ||
                (Boolean(selectedAttr) && column.isDuplicateHeader) ||
                (Boolean(selectedAttr) && !attrMeta);

              let statusBadge: React.ReactNode;
              if (column.isDuplicateHeader && !selectedAttr) {
                statusBadge = (
                  <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    Duplicate Header (Ignored)
                  </span>
                );
              } else if (isInvalidMapping) {
                statusBadge = (
                  <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    Invalid Mapping
                  </span>
                );
              } else if (selectedAttr) {
                statusBadge = (
                  <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {isAutoSuggested ? "Mapped (Suggested)" : "Mapped"}
                  </span>
                );
              } else {
                statusBadge = (
                  <span className="inline-flex rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                    Unmapped (Ignored)
                  </span>
                );
              }

              return (
                <tr key={column.key} className="bg-white dark:bg-zinc-900">
                  <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-zinc-100">
                    <div className="flex items-center gap-2">
                      <span>{column.header}</span>
                      {column.isDuplicateHeader && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          Duplicate #{column.occurrence}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="max-w-[220px] truncate px-4 py-3 text-zinc-500 dark:text-zinc-400">
                    {firstSampleValues[column.key] || "—"}
                  </td>

                  <td className="px-4 py-3">
                    <select
                      aria-label={`Map Excel column ${column.header}`}
                      value={selectedAttr}
                      disabled={isValidating}
                      onChange={(e) => onChangeMapping(column.key, e.target.value)}
                      className="w-full min-w-[200px] rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-xs font-medium text-zinc-800 focus:border-[#172554] focus:bg-white focus:outline-hidden dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                    >
                      <option value="">— Ignore / Do not import —</option>
                      {attributes.map((attr) => {
                        const usedElsewhere =
                          mappedAttributesSet.has(attr.name) &&
                          selectedAttr !== attr.name;

                        return (
                          <option
                            key={attr.name}
                            value={attr.name}
                            disabled={usedElsewhere}
                          >
                            {attr.label}
                            {attr.required ? " *" : ""}
                            {usedElsewhere ? " (already mapped)" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </td>

                  <td className="px-4 py-3">{statusBadge}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
          Mandatory attributes marked with <span className="font-bold text-rose-500">*</span>. Unmapped optional columns are safely ignored during import.
        </p>

        <button
          type="button"
          disabled={!canProceed}
          onClick={() => void onProceedToPreview()}
          className="rounded-xl bg-[#172554] px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1e3a8a] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {isValidating ? "Validating Rows..." : "Validate & Preview Rows"}
        </button>
      </div>
    </div>
  );
}
