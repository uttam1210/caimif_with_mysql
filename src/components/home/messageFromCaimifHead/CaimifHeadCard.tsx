import React from "react";
import Image from "next/image";

export interface CaimifHeadCardProps {
  name?: string;
  title?: string;
  subtitle?: string;
  imageUrl?: string;
  initials?: string;
  className?: string;
}

/**
 * CaimifHeadCard Component
 *
 * Dedicated card component for the Head of CAIMIF.
 * Displays an enlarged circular portrait alongside the Head's name, title, and subtitle.
 */
export default function CaimifHeadCard({
  name = "Dr. Ashok Kumar",
  title = "HEAD CAIMIF",
  subtitle = "Professor and Head Physics",
  imageUrl = "/images/caimif-head.webp",
  initials = "AK",
  className = "",
}: CaimifHeadCardProps) {
  return (
    <div
      className={`flex h-full w-full max-w-[340px] sm:max-w-[360px] mx-auto flex-col items-center justify-center rounded-3xl border border-zinc-200/80 bg-white p-6 sm:p-8 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900 ${className}`}
    >
      {/* Enlarged Circular Profile Portrait */}
      <div className="relative mx-auto flex h-36 w-36 sm:h-44 sm:w-44 items-center justify-center rounded-full bg-gradient-to-br from-[#172554] via-blue-900 to-[#00191E] text-white shadow-md ring-4 ring-white dark:ring-zinc-800 overflow-hidden">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={name}
            width={176}
            height={176}
            className="h-full w-full object-cover object-top"
          />
        ) : (
          <span className="text-4xl sm:text-5xl font-extrabold tracking-wider">
            {initials}
          </span>
        )}
      </div>

      {/* Name, Title & Subtitle */}
      <h3 className="mt-5 text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
        {name}
      </h3>
      <p className="mt-1.5 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
        {title}
      </p>
      {subtitle && (
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {subtitle}
        </p>
      )}
    </div>
  );
}
