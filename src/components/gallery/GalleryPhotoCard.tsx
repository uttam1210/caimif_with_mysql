"use client";

import React from "react";
import type { GalleryPhotoCardProps } from "./types";

/**
 * GalleryPhotoCard Component
 *
 * Displays an individual photograph and its description inside `/gallery/[id]`.
 * Clicking the image invokes `onSelect` to open the enlarged lightbox view.
 */
export default function GalleryPhotoCard({
  photo,
  albumTitle,
  onSelect,
}: GalleryPhotoCardProps) {
  const imageAlt = photo.description || albumTitle;
  const canEnlarge = Boolean(photo.imageUrl && onSelect);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800">
        {photo.imageUrl ? (
          canEnlarge ? (
            <button
              type="button"
              onClick={() => onSelect?.(photo)}
              aria-label={`Enlarge image: ${imageAlt}`}
              className="relative block h-full w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#172554]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.imageUrl}
                alt={imageAlt}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-zinc-950/65 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100"
              >
                Click to enlarge
              </span>
            </button>
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={photo.imageUrl}
              alt={imageAlt}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          )
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs font-medium text-zinc-400 dark:text-zinc-500">
            Image unavailable
          </div>
        )}
      </div>

      {photo.description && (
        <div className="p-4 border-t border-zinc-100 dark:border-zinc-800">
          <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed break-words">
            {photo.description}
          </p>
        </div>
      )}
    </article>
  );
}
