import type { DetailModalField } from "./types";

interface ResearchDomainModalSource {
  title: string;
  shortDescription: string;
  description: string;
  customFields?: Array<{
    label: string;
    value: string;
    isUrl?: boolean;
  }>;
}

/**
 * Builds the non-image modal detail rows for a `ResearchDomain` record
 * shared between the Home page and Research page modals.
 */
export function buildResearchDomainDetailFields(
  domain: ResearchDomainModalSource
): DetailModalField[] {
  const fields: DetailModalField[] = [
    { key: "title", label: "DOMAIN TITLE", value: domain.title },
    {
      key: "shortDescription",
      label: "CRUX OF THE DOMAIN",
      value: domain.shortDescription,
    },
    { key: "description", label: "DESCRIPTION", value: domain.description },
  ];

  for (const customField of domain.customFields ?? []) {
    fields.push({
      key: `custom-${customField.label}`,
      label: customField.label,
      value: customField.value,
      isWeblink: customField.isUrl,
    });
  }

  return fields;
}
