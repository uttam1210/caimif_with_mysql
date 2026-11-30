import type { SpreadsheetAttributeMetadata } from "@/server/utils/bulkImport/excelWorkbookParser";
import { Prisma } from "../../../../prisma/generated/prisma/client";
import { BOOK_MAX_YEAR, BOOK_MIN_YEAR } from "./book.constants";

export type ImportableBookAttribute = Exclude<
  keyof typeof Prisma.BookScalarFieldEnum,
  "id" | "createdAt" | "updatedAt"
>;

export type BookAttributeMetadata =
  SpreadsheetAttributeMetadata<ImportableBookAttribute>;

const SYSTEM_MANAGED_BOOK_FIELDS = new Set<string>([
  "id",
  "createdAt",
  "updatedAt",
]);

/**
 * Constraint metadata keyed by generated `Prisma.BookScalarFieldEnum` entries
 * so `prisma/models/book.prisma` and `book.validation.ts` remain the authoritative schema source.
 */
const BOOK_ATTRIBUTE_CONSTRAINTS: Record<
  ImportableBookAttribute,
  Omit<BookAttributeMetadata, "name">
> = {
  year: {
    label: "Year",
    required: false,
    nullable: true,
    unique: false,
    type: "int",
    minValue: BOOK_MIN_YEAR,
    maxValue: BOOK_MAX_YEAR,
    aliases: ["year", "publication year", "pub year", "yr"],
  },
  domain: {
    label: "Domain",
    required: false,
    nullable: true,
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
      "book title",
      "title of book",
      "name of book",
      "publication title",
    ],
  },
  bookAuthor: {
    label: "Book Author",
    required: true,
    nullable: false,
    unique: false,
    type: "string",
    aliases: [
      "bookauthor",
      "book_author",
      "book author",
      "book authors",
      "author",
      "authors",
      "author name",
      "author names",
    ],
  },
  authorFromCaimif: {
    label: "Author From CAIMIF",
    required: false,
    nullable: true,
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
    aliases: ["quartile", "q ranking", "quartile ranking", "rank"],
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
      "book link",
      "isbn link",
    ],
  },
};

/**
 * Builds the authoritative list of importable `Book` attributes directly from
 * Prisma's generated `BookScalarFieldEnum`.
 */
export function getImportableBookAttributes(): BookAttributeMetadata[] {
  const prismaScalarNames = Object.values(Prisma.BookScalarFieldEnum).filter(
    (fieldName): fieldName is ImportableBookAttribute =>
      !SYSTEM_MANAGED_BOOK_FIELDS.has(fieldName)
  );

  return prismaScalarNames.map((name) => ({
    name,
    ...BOOK_ATTRIBUTE_CONSTRAINTS[name],
  }));
}

export function getImportableBookAttributeMap(): Map<
  ImportableBookAttribute,
  BookAttributeMetadata
> {
  return new Map(
    getImportableBookAttributes().map((attr) => [attr.name, attr])
  );
}
