"use client";

import React, { useState } from "react";
import RecordDetailModal from "./RecordDetailModal";
import { buildResearchDomainDetailFields } from "./researchDomainModalFields";
import ResearchDomainCard from "./ResearchDomainCard";
import type { ResearchDomainPageItem } from "./types";

interface ResearchDomainsGridClientProps {
  items: ResearchDomainPageItem[];
}

/**
 * ResearchDomainsGridClient Component
 *
 * Renders clickable `ResearchDomainCard` items in a responsive grid and opens
 * `RecordDetailModal` outside card transform boundaries to show every non-image
 * attribute of the clicked Research Domain.
 */
export default function ResearchDomainsGridClient({
  items,
}: ResearchDomainsGridClientProps) {
  const [selectedDomain, setSelectedDomain] =
    useState<ResearchDomainPageItem | null>(null);

  return (
    <>
      <div className="mt-8 flex flex-wrap justify-center gap-5">
        {items.map((domain) => (
          <ResearchDomainCard
            key={domain.id}
            domain={domain}
            onSelect={setSelectedDomain}
          />
        ))}
      </div>

      <RecordDetailModal
        isOpen={Boolean(selectedDomain)}
        badgeLabel="Research Domain"
        title={selectedDomain?.title ?? "Research Domain"}
        fields={
          selectedDomain ? buildResearchDomainDetailFields(selectedDomain) : []
        }
        onClose={() => setSelectedDomain(null)}
      />
    </>
  );
}
