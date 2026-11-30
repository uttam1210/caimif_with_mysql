"use client";

import React, { useMemo, useState } from "react";
import BulkImportStepIndicator from "@/components/admin/dashboard/shared/bulkImport/BulkImportStepIndicator";
import SpreadsheetColumnMappingStep from "@/components/admin/dashboard/shared/bulkImport/SpreadsheetColumnMappingStep";
import SpreadsheetImportResultsStep from "@/components/admin/dashboard/shared/bulkImport/SpreadsheetImportResultsStep";
import SpreadsheetUploadStep from "@/components/admin/dashboard/shared/bulkImport/SpreadsheetUploadStep";
import SpreadsheetValidationPreviewStep from "@/components/admin/dashboard/shared/bulkImport/SpreadsheetValidationPreviewStep";
import type {
  BulkImportErrorDisplayItem,
  BulkImportPreviewColumn,
  BulkImportPreviewRowDisplay,
} from "@/components/admin/dashboard/shared/bulkImport/types";
import {
  executeBookChapterBulkImport,
  parseBookChapterBulkExcel,
  validateBookChapterBulkImport,
} from "@/lib/api/bookChapter.api";
import type {
  BookChapterBulkImportExecutionResult,
  BookChapterBulkImportParseResult,
  BookChapterBulkImportStep,
  BookChapterBulkImportValidationError,
  BookChapterBulkImportValidationResult,
  BulkImportBookChaptersProps,
} from "./types";

function mapErrorsForDisplay(
  errors: BookChapterBulkImportValidationError[]
): BulkImportErrorDisplayItem[] {
  return errors.map((err) => ({
    rowNumber: err.rowNumber,
    columnName: err.columnName,
    attributeName: err.bookChapterAttribute,
    invalidValue: err.invalidValue,
    reason: err.reason,
  }));
}

/**
 * BulkImportBookChapters Component
 *
 * SecurityAdmin-only 5-step Excel/CSV import workflow for the Prisma `BookChapter` model:
 * 1. Upload & ExcelJS parse
 * 2. Dynamic Excel-to-Book Chapter column mapping (auto-suggested from Prisma + manual edits)
 * 3. Server-side row validation preview & error report
 * 4. Transactional import execution
 * 5. Import summary confirmation & rejected rows inspection
 */
export default function BulkImportBookChapters({
  onImportComplete,
}: BulkImportBookChaptersProps = {}) {
  const [step, setStep] = useState<BookChapterBulkImportStep>("upload");
  const [parseResult, setParseResult] =
    useState<BookChapterBulkImportParseResult | null>(null);
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [validationResult, setValidationResult] =
    useState<BookChapterBulkImportValidationResult | null>(null);
  const [executionResult, setExecutionResult] =
    useState<BookChapterBulkImportExecutionResult | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleReset = () => {
    setStep("upload");
    setParseResult(null);
    setMappings({});
    setValidationResult(null);
    setExecutionResult(null);
    setErrorMsg(null);
    setIsLoading(false);
  };

  const handleUploadFile = async (file: File) => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const parsed = await parseBookChapterBulkExcel(file);
      setParseResult(parsed);
      setMappings({ ...parsed.suggestedMappings });
      setValidationResult(null);
      setExecutionResult(null);
      setStep("mapping");
    } catch (error: unknown) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : "Failed to upload or parse Excel file."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangeMapping = (
    columnKey: string,
    bookChapterAttribute: string
  ) => {
    setErrorMsg(null);
    setMappings((prev) => {
      const next = { ...prev };
      if (!bookChapterAttribute) {
        delete next[columnKey];
      } else {
        next[columnKey] = bookChapterAttribute;
      }
      return next;
    });
  };

  const handleProceedToPreview = async () => {
    if (!parseResult) return;
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const validated = await validateBookChapterBulkImport({
        uploadSessionId: parseResult.uploadSessionId,
        mappings,
      });
      setValidationResult(validated);
      setStep("preview");
    } catch (error: unknown) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : "Failed to validate mapped Excel rows."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecuteImport = async () => {
    if (!parseResult || isLoading) return;
    setErrorMsg(null);
    setIsLoading(true);
    setStep("importing");

    try {
      const summary = await executeBookChapterBulkImport({
        uploadSessionId: parseResult.uploadSessionId,
        mappings,
      });
      setExecutionResult(summary);
      setStep("results");
      if (summary.importedCount > 0 && onImportComplete) {
        onImportComplete();
      }
    } catch (error: unknown) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : "Bulk import execution failed."
      );
      setStep("preview");
    } finally {
      setIsLoading(false);
    }
  };

  // Derive preview columns dynamically from backend Prisma BookChapter metadata for mapped fields
  const previewColumns: BulkImportPreviewColumn[] = useMemo(() => {
    if (!parseResult) return [];
    const mappedSet = new Set(Object.values(mappings).filter(Boolean));
    return parseResult.bookChapterAttributes
      .filter((attr) => attr.required || mappedSet.has(attr.name))
      .map((attr) => ({
        key: attr.name,
        label: attr.label,
        mono: attr.type === "int" || attr.type === "url",
      }));
  }, [parseResult, mappings]);

  const previewRowsDisplay: BulkImportPreviewRowDisplay[] = useMemo(() => {
    if (!validationResult) return [];
    return validationResult.rowsPreview.map((row) => ({
      rowNumber: row.rowNumber,
      status: row.status,
      values: { ...row.mappedValues },
      errorsCount: row.errors.length,
    }));
  }, [validationResult]);

  return (
    <div className="space-y-5">
      <BulkImportStepIndicator currentStep={step} />

      {step === "upload" && (
        <SpreadsheetUploadStep
          title="Upload Book Chapter Spreadsheet"
          inputId="book-chapter-bulk-excel-input"
          isUploading={isLoading}
          errorMsg={errorMsg}
          onUploadFile={handleUploadFile}
        />
      )}

      {step === "mapping" && parseResult && (
        <SpreadsheetColumnMappingStep
          entityLabel="Book Chapter"
          fileName={parseResult.fileName}
          sheetName={parseResult.sheetName}
          totalDetectedRows={parseResult.totalDetectedRows}
          skippedEmptyRows={parseResult.skippedEmptyRows}
          columns={parseResult.columns}
          attributes={parseResult.bookChapterAttributes}
          suggestedMappings={parseResult.suggestedMappings}
          sampleRows={parseResult.sampleRows}
          mappings={mappings}
          isValidating={isLoading}
          errorMsg={errorMsg}
          onChangeMapping={handleChangeMapping}
          onBackToUpload={handleReset}
          onProceedToPreview={handleProceedToPreview}
        />
      )}

      {(step === "preview" || step === "importing") && validationResult && (
        <SpreadsheetValidationPreviewStep
          entityLabel="Book Chapter"
          totalDetectedRows={validationResult.totalDetectedRows}
          skippedEmptyRows={validationResult.skippedEmptyRows}
          validCount={validationResult.validCount}
          rejectedCount={validationResult.rejectedCount}
          duplicateCount={validationResult.duplicateCount}
          validationErrors={mapErrorsForDisplay(
            validationResult.validationErrors
          )}
          rowsPreview={previewRowsDisplay}
          previewColumns={previewColumns}
          isImporting={isLoading || step === "importing"}
          errorMsg={errorMsg}
          onBackToMapping={() => {
            setErrorMsg(null);
            setStep("mapping");
          }}
          onExecuteImport={handleExecuteImport}
        />
      )}

      {step === "results" && executionResult && (
        <SpreadsheetImportResultsStep
          entityLabel="Book Chapter"
          summaryMessage={executionResult.summaryMessage}
          totalDetectedRows={executionResult.totalDetectedRows}
          importedCount={executionResult.importedCount}
          rejectedCount={executionResult.rejectedCount}
          duplicateCount={executionResult.duplicateCount}
          skippedEmptyRows={executionResult.skippedEmptyRows}
          validationErrors={mapErrorsForDisplay(
            executionResult.validationErrors
          )}
          onStartNewImport={handleReset}
        />
      )}
    </div>
  );
}
