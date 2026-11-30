import type { SpreadsheetAttributeMetadata } from "@/server/utils/bulkImport/excelWorkbookParser";
import { Prisma } from "../../../../prisma/generated/prisma/client";
import {
  BOOK_CHAPTER_MAX_YEAR,
  BOOK_CHAPTER_MIN_YEAR,
} from "./bookChapter.constants";

export type ImportableBookChapterAttribute = Exclude<
  keyof typeof Prisma.BookChapterScalarFieldEnum,
  "id" | "createdAt" | "updatedAt"
>;

export type BookChapterAttributeMetadata =
  SpreadsheetAttributeMetadata<ImportableBookChapterAttribute>;

const SYSTEM_MANAGED_BOOK_CHAPTER_FIELDS = new Set<string>([
  "id",
  "createdAt",
  "updatedAt",
]);

/**
 * Constraint metadata keyed by generated `Prisma.BookChapterScalarFieldEnum` entries
 * so `prisma/models/bookChapter.prisma` and `bookChapter.validation.ts` remain the authoritative schema source.
 */
const BOOK_CHAPTER_ATTRIBUTE_CONSTRAINTS: Record<
  ImportableBookChapterAttribute,
  Omit<BookChapterAttributeMetadata, "name">
> = {
  year: {
    label: "Year",
    required: false,
    nullable: true,
    unique: false,
    type: "int",
    minValue: BOOK_CHAPTER_MIN_YEAR,
    maxValue: BOOK_CHAPTER_MAX_YEAR,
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
  chapterTitle: {
    label: "Chapter Title",
    required: true,
    nullable: false,
    unique: false,
    type: "string",
    aliases: [
      "chaptertitle",
      "chapter_title",
      "chapter title",
      "title",
      "title of chapter",
      "paper title",
      "chapter name",
    ],
  },
  bookName: {
    label: "Book Name",
    required: true,
    nullable: false,
    unique: false,
    type: "string",
    aliases: [
      "bookname",
      "book_name",
      "book name",
      "book title",
      "title of book",
      "name of book",
      "book",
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
      "chapter link",
      "book link",
    ],
  },
};

/**
 * Builds the authoritative list of importable `BookChapter` attributes directly from
 * Prisma's generated `BookChapterScalarFieldEnum`.
 */
export function getImportableBookChapterAttributes(): BookChapterAttributeMetadata[] {
  const prismaScalarNames = Object.values(
    Prisma.BookChapterScalarFieldEnum
  ).filter(
    (fieldName): fieldName is ImportableBookChapterAttribute =>
      !SYSTEM_MANAGED_BOOK_CHAPTER_FIELDS.has(fieldName)
  );

  return prismaScalarNames.map((name) => ({
    name,
    ...BOOK_CHAPTER_ATTRIBUTE_CONSTRAINTS[name],
  }));
}

export function getImportableBookChapterAttributeMap(): Map<
  ImportableBookChapterAttribute,
  BookChapterAttributeMetadata
> {
  return new Map(
    getImportableBookChapterAttributes().map((attr) => [attr.name, attr])
  );
}
