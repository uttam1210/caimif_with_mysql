"use client";

import React, { useEffect } from "react";
import type { GalleryLightboxModalProps } from "./types";

/**
 * GalleryLightboxModal Component
 *
 * Displays an enlarged photograph in a full-viewport blurred backdrop with
 * keyboard navigation (`Escape`, `ArrowLeft`, `ArrowRight`) and Previous/Next controls.
 */
export default function GalleryLightboxModal({
  isOpen,
  photo,
  albumTitle,
  currentIndex,
  totalCount,
  onClose,
  onPrevious,
  onNext,
}: GalleryLightboxModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      } else if (event.key === "ArrowLeft" && onPrevious && totalCount > 1) {
        onPrevious();
      } else if (event.key === "ArrowRight" && onNext && totalCount > 1) {
        onNext();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, onPrevious, onNext, totalCount]);

  if (!isOpen || !photo?.imageUrl) {
    return null;
  }

  const hasMultiple = totalCount > 1;
  const caption = photo.description || albumTitle;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gallery-lightbox-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 p-4 sm:p-6 backdrop-blur-md"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 text-white shadow-2xl"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <h2
              id="gallery-lightbox-title"
              className="truncate text-sm font-semibold text-zinc-100"
            >
              {albumTitle}
            </h2>
            {totalCount > 0 && (
              <span className="shrink-0 rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-xs font-medium text-zinc-300">
                {currentIndex + 1} / {totalCount}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close enlarged image"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white cursor-pointer"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Enlarged Image Stage */}
        <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black/40 p-3 sm:p-6">
          {hasMultiple && onPrevious && (
            <button
              type="button"
              onClick={onPrevious}
              aria-label="Previous image"
              className="absolute left-3 sm:left-5 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-zinc-700/80 bg-zinc-900/80 text-white shadow-md backdrop-blur-xs transition-colors hover:bg-zinc-800 cursor-pointer"
            >
              &larr;
            </button>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo.imageUrl}
            alt={caption}
            className="max-h-[72vh] w-auto max-w-full rounded-lg object-contain select-none"
          />

          {hasMultiple && onNext && (
            <button
              type="button"
              onClick={onNext}
              aria-label="Next image"
              className="absolute right-3 sm:right-5 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-zinc-700/80 bg-zinc-900/80 text-white shadow-md backdrop-blur-xs transition-colors hover:bg-zinc-800 cursor-pointer"
            >
              &rarr;
            </button>
          )}
        </div>

        {/* Caption */}
        {photo.description && (
          <div className="border-t border-zinc-800 bg-zinc-950 px-5 py-3.5">
            <p className="text-sm text-zinc-200 leading-relaxed break-words">
              {photo.description}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
