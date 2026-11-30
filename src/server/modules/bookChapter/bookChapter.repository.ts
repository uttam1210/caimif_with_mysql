import { getPrisma } from "@/server/database/prisma";
import type { BookChapter, Prisma } from "../../../../prisma/generated/prisma/client";
import type {
  CreateBookChapterInput,
  ListBookChaptersQuery,
  UpdateBookChapterInput,
} from "./bookChapter.types";

/**
 * Builds Prisma `where` filter clauses from validated query parameters,
 * utilizing indexed `year` and `domain` columns before text matching.
 */
function buildBookChapterWhereClause(
  query: ListBookChaptersQuery
): Prisma.BookChapterWhereInput {
  const where: Prisma.BookChapterWhereInput = {};

  if (query.year !== undefined) {
    where.year = query.year;
  }

  if (query.domain !== undefined) {
    where.domain = query.domain;
  }

  if (query.search !== undefined) {
    const orFilters: Prisma.BookChapterWhereInput[] = [
      { domain: { contains: query.search } },
      { chapterTitle: { contains: query.search } },
      { bookName: { contains: query.search } },
      { authorFromCaimif: { contains: query.search } },
      { otherAuthors: { contains: query.search } },
      { publisher: { contains: query.search } },
      { indexing: { contains: query.search } },
      { quartile: { contains: query.search } },
      { weblink: { contains: query.search } },
    ];

    const numericSearch = Number(query.search);
    if (Number.isInteger(numericSearch) && query.search.trim().length === 4) {
      orFilters.push({ year: numericSearch });
    }

    where.OR = orFilters;
  }

  return where;
}

/**
 * Repository encapsulating all Prisma ORM operations for the `BookChapter` model.
 * Contains zero business logic or HTTP request/response handling.
 */
export const bookChapterRepository = {
  async findManyPaginated(
    query: ListBookChaptersQuery
  ): Promise<{ items: BookChapter[]; total: number }> {
    const prisma = getPrisma();
    const where = buildBookChapterWhereClause(query);
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      prisma.bookChapter.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip,
        take: query.limit,
      }),
      prisma.bookChapter.count({ where }),
    ]);

    return { items, total };
  },

  async findById(id: string): Promise<BookChapter | null> {
    const prisma = getPrisma();
    return prisma.bookChapter.findUnique({ where: { id } });
  },

  async create(data: CreateBookChapterInput): Promise<BookChapter> {
    const prisma = getPrisma();
    return prisma.bookChapter.create({
      data: {
        year: data.year ?? null,
        domain: data.domain ?? null,
        chapterTitle: data.chapterTitle,
        bookName: data.bookName,
        authorFromCaimif: data.authorFromCaimif ?? null,
        otherAuthors: data.otherAuthors ?? null,
        publisher: data.publisher ?? null,
        indexing: data.indexing ?? null,
        quartile: data.quartile ?? null,
        weblink: data.weblink ?? null,
      },
    });
  },

  async update(id: string, data: UpdateBookChapterInput): Promise<BookChapter> {
    const prisma = getPrisma();
    return prisma.bookChapter.update({
      where: { id },
      data,
    });
  },

  async delete(id: string): Promise<BookChapter> {
    const prisma = getPrisma();
    return prisma.bookChapter.delete({ where: { id } });
  },

  /**
   * Fetches lightweight `(year, chapterTitle, bookName)` signatures for candidate years
   * (including nullable `year`) to detect pre-existing BookChapter duplicates.
   */
  async findExistingSignaturesForYears(
    years: Array<number | null>
  ): Promise<
    Array<{ year: number | null; chapterTitle: string; bookName: string }>
  > {
    if (years.length === 0) {
      return [];
    }

    const hasNull = years.includes(null);
    const numericYears = Array.from(
      new Set(years.filter((y): y is number => typeof y === "number"))
    );

    const where: Prisma.BookChapterWhereInput =
      hasNull && numericYears.length > 0
        ? { OR: [{ year: null }, { year: { in: numericYears } }] }
        : hasNull
          ? { year: null }
          : { year: { in: numericYears } };

    const prisma = getPrisma();
    return prisma.bookChapter.findMany({
      where,
      select: {
        year: true,
        chapterTitle: true,
        bookName: true,
      },
    });
  },

  /**
   * Inserts validated book chapter rows atomically within a Prisma transaction,
   * performing an in-transaction duplicate guard against concurrent writers
   * and batching writes in chunks.
   */
  async createManyTransactional(
    records: CreateBookChapterInput[],
    buildDuplicateKey: (
      year: number | null,
      chapterTitle: string,
      bookName: string
    ) => string
  ): Promise<{
    importedCount: number;
    concurrentDuplicateKeys: string[];
  }> {
    if (records.length === 0) {
      return { importedCount: 0, concurrentDuplicateKeys: [] };
    }

    const prisma = getPrisma();
    const CHUNK_SIZE = 250;

    return prisma.$transaction(async (tx) => {
      const candidateYears = Array.from(
        new Set(records.map((rec) => rec.year ?? null))
      );
      const hasNull = candidateYears.includes(null);
      const numericYears = candidateYears.filter(
        (y): y is number => typeof y === "number"
      );

      const where: Prisma.BookChapterWhereInput =
        hasNull && numericYears.length > 0
          ? { OR: [{ year: null }, { year: { in: numericYears } }] }
          : hasNull
            ? { year: null }
            : { year: { in: numericYears } };

      const existingRows = await tx.bookChapter.findMany({
        where,
        select: {
          year: true,
          chapterTitle: true,
          bookName: true,
        },
      });

      const existingKeySet = new Set(
        existingRows.map((row) =>
          buildDuplicateKey(row.year, row.chapterTitle, row.bookName)
        )
      );

      const concurrentDuplicates: string[] = [];
      const insertableRecords: CreateBookChapterInput[] = [];

      for (const rec of records) {
        const key = buildDuplicateKey(
          rec.year ?? null,
          rec.chapterTitle,
          rec.bookName
        );
        if (existingKeySet.has(key)) {
          concurrentDuplicates.push(key);
        } else {
          existingKeySet.add(key);
          insertableRecords.push(rec);
        }
      }

      let importedCount = 0;
      for (let i = 0; i < insertableRecords.length; i += CHUNK_SIZE) {
        const chunk = insertableRecords.slice(i, i + CHUNK_SIZE).map((data) => ({
          year: data.year ?? null,
          domain: data.domain ?? null,
          chapterTitle: data.chapterTitle,
          bookName: data.bookName,
          authorFromCaimif: data.authorFromCaimif ?? null,
          otherAuthors: data.otherAuthors ?? null,
          publisher: data.publisher ?? null,
          indexing: data.indexing ?? null,
          quartile: data.quartile ?? null,
          weblink: data.weblink ?? null,
        }));

        const batchResult = await tx.bookChapter.createMany({ data: chunk });
        importedCount += batchResult.count;
      }

      return {
        importedCount,
        concurrentDuplicateKeys: concurrentDuplicates,
      };
    });
  },
};
