import type { SpreadsheetAttributeMetadata } from "@/server/utils/bulkImport/excelWorkbookParser";
import { Prisma } from "../../../../prisma/generated/prisma/client";
import { JOURNAL_MAX_YEAR, JOURNAL_MIN_YEAR } from "./journal.constants";

export type ImportableJournalAttribute = Exclude<
  keyof typeof Prisma.JournalScalarFieldEnum,
  "id" | "createdAt" | "updatedAt"
>;

export type JournalAttributeMetadata =
  SpreadsheetAttributeMetadata<ImportableJournalAttribute>;

const SYSTEM_MANAGED_JOURNAL_FIELDS = new Set<string>([
  "id",
  "createdAt",
  "updatedAt",
]);

/**
 * Constraint metadata keyed by generated `Prisma.JournalScalarFieldEnum` entries
 * so `prisma/models/journal.prisma` and `journal.validation.ts` remain the single source of truth.
 */
const JOURNAL_ATTRIBUTE_CONSTRAINTS: Record<
  ImportableJournalAttribute,
  Omit<JournalAttributeMetadata, "name">
> = {
  year: {
    label: "Year",
    required: true,
    nullable: false,
    unique: false,
    type: "int",
    minValue: JOURNAL_MIN_YEAR,
    maxValue: JOURNAL_MAX_YEAR,
    aliases: ["year", "publication year", "pub year", "yr"],
  },
  domain: {
    label: "Domain",
    required: true,
    nullable: false,
    unique: false,
    type: "string",
    maxLength: 191,
    aliases: ["domain", "research domain", "field", "research area", "area", "subject"],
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
      "journal paper title",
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
  journalName: {
    label: "Journal Name",
    required: true,
    nullable: false,
    unique: false,
    type: "string",
    aliases: [
      "journalname",
      "journal_name",
      "journal name",
      "journal",
      "name of journal",
      "journal title",
      "publication",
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
    aliases: ["quartile", "journal quartile", "q ranking", "quartile ranking", "rank"],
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
 * Builds the authoritative list of importable `Journal` attributes directly from
 * Prisma's generated `JournalScalarFieldEnum`.
 */
export function getImportableJournalAttributes(): JournalAttributeMetadata[] {
  const prismaScalarNames = Object.values(Prisma.JournalScalarFieldEnum).filter(
    (fieldName): fieldName is ImportableJournalAttribute =>
      !SYSTEM_MANAGED_JOURNAL_FIELDS.has(fieldName)
  );

  return prismaScalarNames.map((name) => ({
    name,
    ...JOURNAL_ATTRIBUTE_CONSTRAINTS[name],
  }));
}

export function getImportableJournalAttributeMap(): Map<
  ImportableJournalAttribute,
  JournalAttributeMetadata
> {
  return new Map(
    getImportableJournalAttributes().map((attr) => [attr.name, attr])
  );
}
