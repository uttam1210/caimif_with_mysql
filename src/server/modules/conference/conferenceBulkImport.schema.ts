import type { SpreadsheetAttributeMetadata } from "@/server/utils/bulkImport/excelWorkbookParser";
import { Prisma } from "../../../../prisma/generated/prisma/client";
import {
  CONFERENCE_MAX_YEAR,
  CONFERENCE_MIN_YEAR,
} from "./conference.constants";

export type ImportableConferenceAttribute = Exclude<
  keyof typeof Prisma.ConferenceScalarFieldEnum,
  "id" | "createdAt" | "updatedAt"
>;

export type ConferenceAttributeMetadata =
  SpreadsheetAttributeMetadata<ImportableConferenceAttribute>;

const SYSTEM_MANAGED_CONFERENCE_FIELDS = new Set<string>([
  "id",
  "createdAt",
  "updatedAt",
]);

/**
 * Constraint metadata keyed by generated `Prisma.ConferenceScalarFieldEnum` entries
 * so `prisma/models/conference.prisma` and `conference.validation.ts` remain the authoritative schema source.
 */
const CONFERENCE_ATTRIBUTE_CONSTRAINTS: Record<
  ImportableConferenceAttribute,
  Omit<ConferenceAttributeMetadata, "name">
> = {
  year: {
    label: "Year",
    required: true,
    nullable: false,
    unique: false,
    type: "int",
    minValue: CONFERENCE_MIN_YEAR,
    maxValue: CONFERENCE_MAX_YEAR,
    aliases: ["year", "publication year", "conference year", "pub year", "yr"],
  },
  domain: {
    label: "Domain",
    required: true,
    nullable: false,
    unique: false,
    type: "string",
    maxLength: 191,
    aliases: [
      "domain",
      "research domain",
      "field",
      "research area",
      "area",
      "subject",
    ],
  },
  title: {
    label: "Title",
    required: true,
    nullable: false,
    unique: false,
    type: "string",
    aliases: [
      "title",
      "paper title",
      "title of paper",
      "article title",
      "publication title",
      "conference paper title",
    ],
  },
  authorFromCaimif: {
    label: "Author From CAIMIF",
    required: true,
    nullable: false,
    unique: false,
    type: "string",
    aliases: [
      "authorfromcaimif",
      "author_from_caimif",
      "author from caimif",
      "authors from caimif",
      "caimif author",
      "caimif authors",
      "internal authors",
      "primary author",
      "authors",
    ],
  },
  otherAuthors: {
    label: "Other Authors",
    required: false,
    nullable: true,
    unique: false,
    type: "string",
    aliases: [
      "otherauthors",
      "other_authors",
      "other authors",
      "co-authors",
      "coauthors",
      "co authors",
      "external authors",
    ],
  },
  conferenceName: {
    label: "Conference Name",
    required: true,
    nullable: false,
    unique: false,
    type: "string",
    aliases: [
      "conferencename",
      "conference_name",
      "conference name",
      "conference",
      "name of conference",
      "proceedings",
      "conference title",
      "venue",
    ],
  },
  publisher: {
    label: "Publisher",
    required: false,
    nullable: true,
    unique: false,
    type: "string",
    maxLength: 191,
    aliases: ["publisher", "publishing house", "publisher name"],
  },
  indexing: {
    label: "Indexing",
    required: false,
    nullable: true,
    unique: false,
    type: "string",
    maxLength: 191,
    aliases: ["indexing", "index", "indexed in", "indexing body", "database"],
  },
  quartile: {
    label: "Quartile",
    required: false,
    nullable: true,
    unique: false,
    type: "string",
    maxLength: 50,
    aliases: [
      "quartile",
      "conference ranking",
      "q ranking",
      "quartile ranking",
      "rank",
    ],
  },
  weblink: {
    label: "Web Link",
    required: false,
    nullable: true,
    unique: false,
    type: "url",
    aliases: [
      "weblink",
      "web link",
      "link",
      "url",
      "doi",
      "doi link",
      "paper link",
      "article link",
    ],
  },
};

/**
 * Builds the authoritative list of importable `Conference` attributes directly from
 * Prisma's generated `ConferenceScalarFieldEnum`.
 */
export function getImportableConferenceAttributes(): ConferenceAttributeMetadata[] {
  const prismaScalarNames = Object.values(Prisma.ConferenceScalarFieldEnum).filter(
    (fieldName): fieldName is ImportableConferenceAttribute =>
      !SYSTEM_MANAGED_CONFERENCE_FIELDS.has(fieldName)
  );

  return prismaScalarNames.map((name) => ({
    name,
    ...CONFERENCE_ATTRIBUTE_CONSTRAINTS[name],
  }));
}

export function getImportableConferenceAttributeMap(): Map<
  ImportableConferenceAttribute,
  ConferenceAttributeMetadata
> {
  return new Map(
    getImportableConferenceAttributes().map((attr) => [attr.name, attr])
  );
}
