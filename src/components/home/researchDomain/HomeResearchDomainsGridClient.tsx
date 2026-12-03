"use client";

import React, { useState } from "react";
import RecordDetailModal from "@/components/research/RecordDetailModal";
import { buildResearchDomainDetailFields } from "@/components/research/researchDomainModalFields";
import ResearchDomainCard from "./ResearchDomainCard";
import type { HomeResearchDomainItem } from "./types";

interface HomeResearchDomainsGridClientProps {
  items: HomeResearchDomainItem[];
}

/**
 * HomeResearchDomainsGridClient Component
 *
 * Renders interactive Core Research Domain cards on the Home page and mounts
 * `RecordDetailModal` outside card transform wrappers so fixed modal centering
 * and scroll lock behave consistently.
 */
export default function HomeResearchDomainsGridClient({
  items,
}: HomeResearchDomainsGridClientProps) {
  const [selectedDomain, setSelectedDomain] =
    useState<HomeResearchDomainItem | null>(null);

  return (
    <>
      <div className="flex flex-wrap justify-center gap-6">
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
