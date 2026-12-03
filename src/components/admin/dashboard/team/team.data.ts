import type { TeamCategory, TeamCategoryOption, TeamTabItem } from "./types";

/**
 * Tab definitions for the Team dashboard section.
 * Decoupled from TeamView to separate presentation data from UI JSX.
 */
export const TEAM_TABS: TeamTabItem[] = [
  {
    id: "list",
    label: "List of Members",
  },
  {
    id: "add",
    label: "Add Members",
  },
];

/**
 * Category options synchronized with `enum TeamCategory` in `prisma/models/team.prisma`.
 */
export const TEAM_CATEGORY_OPTIONS: TeamCategoryOption[] = [
  { value: "HEAD", label: "Head" },
  { value: "PROFESSOR", label: "Professor" },
  { value: "PHD_SCHOLAR", label: "PhD Scholar" },
  { value: "ALUMNI", label: "Alumni" },
];

/**
 * Human-readable display labels keyed by `TeamCategory`.
 */
export const TEAM_CATEGORY_LABELS: Record<TeamCategory, string> = {
  HEAD: "Head",
  PROFESSOR: "Professor",
  PHD_SCHOLAR: "PhD Scholar",
  ALUMNI: "Alumni",
};

/**
 * Key names and UI metadata for optional Team member profile/social links.
 */
export type TeamSocialLinkKey = "linkedinUrl" | "shardaProfileUrl" | "otherUrl";

export interface TeamSocialLinkFieldConfig {
  key: TeamSocialLinkKey;
  label: string;
  placeholder: string;
}

export const TEAM_SOCIAL_LINK_FIELDS: TeamSocialLinkFieldConfig[] = [
  {
    key: "linkedinUrl",
    label: "LinkedIn URL",
    placeholder: "https://www.linkedin.com/in/username",
  },
  {
    key: "shardaProfileUrl",
    label: "Sharda Profile URL",
    placeholder: "https://www.sharda.ac.in/faculty/...",
  },
  {
    key: "otherUrl",
    label: "Other URL",
    placeholder: "https://scholar.google.com/...",
  },
];

/**
 * Validates that an optional URL string uses `http://` or `https://` when non-empty.
 */
export function validateOptionalTeamUrl(
  rawUrl: string,
  label: string
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return `${label} must use http:// or https://.`;
    }
    return null;
  } catch {
    return `${label} must be a valid http:// or https:// URL.`;
  }
}
