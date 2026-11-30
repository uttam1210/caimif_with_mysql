"use client";

import React, { useRef, useState } from "react";

interface SpreadsheetUploadStepProps {
  title: string;
  inputId: string;
  isUploading: boolean;
  errorMsg: string | null;
  onUploadFile: (file: File) => Promise<void> | void;
}

const MAX_CLIENT_BYTES = 100 * 1024 * 1024; // 100 MB

/**
 * Step 1: Handles `.xlsx` and `.csv` file selection, client-side guard validation,
 * and upload/parsing status feedback.
 */
export default function SpreadsheetUploadStep({
  title,
  inputId,
  isUploading,
  errorMsg,
  onUploadFile,
}: SpreadsheetUploadStepProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);

  const validateAndSelectFile = (file: File | null) => {
    setClientError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith(".xls")) {
      setSelectedFile(null);
      setClientError(
        "Legacy .xls format is not supported by ExcelJS. Please save your spreadsheet as .xlsx or .csv and try again."
      );
      return;
    }

    if (!lowerName.endsWith(".xlsx") && !lowerName.endsWith(".csv")) {
      setSelectedFile(null);
      setClientError("Invalid file type. Only .xlsx and .csv files are supported.");
      return;
    }

    if (file.size <= 0) {
      setSelectedFile(null);
      setClientError("The selected file is empty.");
      return;
    }

    if (file.size > MAX_CLIENT_BYTES) {
      setSelectedFile(null);
      setClientError("The selected file exceeds the 100 MB maximum upload limit.");
      return;
    }

    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedFile) {
      setClientError("Please select a .xlsx or .csv file to upload and parse.");
      return;
    }
    await onUploadFile(selectedFile);
  };

  const activeError = clientError || errorMsg;

  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 sm:p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-6">
        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
          {title}
        </h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Upload an Excel (.xlsx) or CSV (.csv) file up to 100 MB. Data will be parsed using ExcelJS so you can map columns dynamically.
        </p>
      </div>

      {activeError && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {activeError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <label
          htmlFor={inputId}
          className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-50/60 px-6 py-10 text-center transition-colors hover:border-[#172554]/50 hover:bg-blue-50/30 dark:border-zinc-700 dark:bg-zinc-950/40 dark:hover:border-blue-500/50"
        >
          <svg
            className="mb-3 h-10 w-10 text-[#172554] dark:text-blue-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.6}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>

          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {selectedFile ? selectedFile.name : "Choose an .xlsx or .csv file"}
          </span>
          <span className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {selectedFile
              ? `${
                  selectedFile.size >= 1024 * 1024
                    ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
                    : `${(selectedFile.size / 1024).toFixed(1)} KB`
                } selected`
              : "Supports .xlsx and .csv spreadsheets (max 100 MB) · Temporary file removed automatically after parsing"}
          </span>

          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/csv"
            disabled={isUploading}
            onChange={(e) => validateAndSelectFile(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
        </label>

        {isUploading && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-[#172554] dark:text-blue-300">
              <span>Uploading and parsing spreadsheet with ExcelJS...</span>
              <span>Processing</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-[#172554] dark:bg-blue-500" />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          {selectedFile && !isUploading ? (
            <button
              type="button"
              onClick={() => {
                setSelectedFile(null);
                setClientError(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Clear File
            </button>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={isUploading || !selectedFile}
            className="rounded-xl bg-[#172554] px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1e3a8a] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {isUploading ? "Parsing Spreadsheet..." : "Upload & Parse File"}
          </button>
        </div>
      </form>
    </div>
  );
}
