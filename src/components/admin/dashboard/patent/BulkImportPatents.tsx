"use client";

import React, { useState } from "react";
import {
  executePatentBulkImport,
  parsePatentBulkExcel,
  validatePatentBulkImport,
} from "@/lib/api/patent.api";
import BulkImportStepIndicator from "./bulkImport/BulkImportStepIndicator";
import ColumnMappingStep from "./bulkImport/ColumnMappingStep";
import ExcelUploadStep from "./bulkImport/ExcelUploadStep";
import ImportResultsStep from "./bulkImport/ImportResultsStep";
import ValidationPreviewStep from "./bulkImport/ValidationPreviewStep";
import type {
  BulkImportExecutionResult,
  BulkImportParseResult,
  BulkImportPatentsProps,
  BulkImportStep,
  BulkImportValidationResult,
} from "./types";

/**
 * BulkImportPatents Component
 *
 * SecurityAdmin-only 5-step Excel import workflow for the Prisma `Patent` model:
 * 1. Upload & ExcelJS parse
 * 2. Dynamic Excel-to-Patent column mapping (auto-suggested + manual edits)
 * 3. Server-side row validation preview & error report
 * 4. Transactional import execution
 * 5. Import summary confirmation & rejected rows inspection
 */
export default function BulkImportPatents({
  onImportComplete,
}: BulkImportPatentsProps = {}) {
  const [step, setStep] = useState<BulkImportStep>("upload");
  const [parseResult, setParseResult] = useState<BulkImportParseResult | null>(
    null
  );
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [validationResult, setValidationResult] =
    useState<BulkImportValidationResult | null>(null);
  const [executionResult, setExecutionResult] =
    useState<BulkImportExecutionResult | null>(null);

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
      const parsed = await parsePatentBulkExcel(file);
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

  const handleChangeMapping = (columnKey: string, patentAttribute: string) => {
    setErrorMsg(null);
    setMappings((prev) => {
      const next = { ...prev };
      if (!patentAttribute) {
        delete next[columnKey];
      } else {
        next[columnKey] = patentAttribute;
      }
      return next;
    });
  };

  const handleProceedToPreview = async () => {
    if (!parseResult) return;
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const validated = await validatePatentBulkImport({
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
      const summary = await executePatentBulkImport({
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

  return (
    <div className="space-y-5">
      <BulkImportStepIndicator currentStep={step} />

      {step === "upload" && (
        <ExcelUploadStep
          isUploading={isLoading}
          errorMsg={errorMsg}
          onUploadFile={handleUploadFile}
        />
      )}

      {step === "mapping" && parseResult && (
        <ColumnMappingStep
          parseResult={parseResult}
          mappings={mappings}
          isValidating={isLoading}
          errorMsg={errorMsg}
          onChangeMapping={handleChangeMapping}
          onBackToUpload={handleReset}
          onProceedToPreview={handleProceedToPreview}
        />
      )}

      {(step === "preview" || step === "importing") && validationResult && (
        <ValidationPreviewStep
          validationResult={validationResult}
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
        <ImportResultsStep
          result={executionResult}
          onStartNewImport={handleReset}
        />
      )}
    </div>
  );
}
