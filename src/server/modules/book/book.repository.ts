import { getPrisma } from "@/server/database/prisma";
import type { Book, Prisma } from "../../../../prisma/generated/prisma/client";
import type {
  CreateBookInput,
  ListBooksQuery,
  UpdateBookInput,
} from "./book.types";

/**
 * Builds Prisma `where` filter clauses from validated query parameters,
 * utilizing indexed `year` and `domain` columns before text matching.
 */
function buildBookWhereClause(query: ListBooksQuery): Prisma.BookWhereInput {
  const where: Prisma.BookWhereInput = {};

  if (query.year !== undefined) {
    where.year = query.year;
  }

  if (query.domain !== undefined) {
    where.domain = query.domain;
  }

  if (query.search !== undefined) {
    const orFilters: Prisma.BookWhereInput[] = [
      { domain: { contains: query.search } },
      { title: { contains: query.search } },
      { bookAuthor: { contains: query.search } },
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
 * Repository encapsulating all Prisma ORM operations for the `Book` model.
 * Contains zero business logic or HTTP request/response handling.
 */
export const bookRepository = {
  async findManyPaginated(
    query: ListBooksQuery
  ): Promise<{ items: Book[]; total: number }> {
    const prisma = getPrisma();
    const where = buildBookWhereClause(query);
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      prisma.book.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip,
        take: query.limit,
      }),
      prisma.book.count({ where }),
    ]);

    return { items, total };
  },

  async findById(id: string): Promise<Book | null> {
    const prisma = getPrisma();
    return prisma.book.findUnique({ where: { id } });
  },

  async create(data: CreateBookInput): Promise<Book> {
    const prisma = getPrisma();
    return prisma.book.create({
      data: {
        year: data.year ?? null,
        domain: data.domain ?? null,
        title: data.title,
        bookAuthor: data.bookAuthor,
        authorFromCaimif: data.authorFromCaimif ?? null,
        otherAuthors: data.otherAuthors ?? null,
        publisher: data.publisher ?? null,
        indexing: data.indexing ?? null,
        quartile: data.quartile ?? null,
        weblink: data.weblink ?? null,
      },
    });
  },

  async update(id: string, data: UpdateBookInput): Promise<Book> {
    const prisma = getPrisma();
    return prisma.book.update({
      where: { id },
      data,
    });
  },

  async delete(id: string): Promise<Book> {
    const prisma = getPrisma();
    return prisma.book.delete({ where: { id } });
  },

  /**
   * Fetches lightweight `(year, title, bookAuthor)` signatures for candidate years
   * (including nullable `year`) to detect pre-existing Book duplicates.
   */
  async findExistingSignaturesForYears(
    years: Array<number | null>
  ): Promise<Array<{ year: number | null; title: string; bookAuthor: string }>> {
    if (years.length === 0) {
      return [];
    }

    const hasNull = years.includes(null);
    const numericYears = Array.from(
      new Set(years.filter((y): y is number => typeof y === "number"))
    );

    const where: Prisma.BookWhereInput =
      hasNull && numericYears.length > 0
        ? { OR: [{ year: null }, { year: { in: numericYears } }] }
        : hasNull
          ? { year: null }
          : { year: { in: numericYears } };

    const prisma = getPrisma();
    return prisma.book.findMany({
      where,
      select: {
        year: true,
        title: true,
        bookAuthor: true,
      },
    });
  },

  /**
   * Inserts validated book rows atomically within a Prisma transaction,
   * performing an in-transaction duplicate guard against concurrent writers
   * and batching writes in chunks.
   */
  async createManyTransactional(
    records: CreateBookInput[],
    buildDuplicateKey: (
      year: number | null,
      title: string,
      bookAuthor: string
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

      const where: Prisma.BookWhereInput =
        hasNull && numericYears.length > 0
          ? { OR: [{ year: null }, { year: { in: numericYears } }] }
          : hasNull
            ? { year: null }
            : { year: { in: numericYears } };

      const existingRows = await tx.book.findMany({
        where,
        select: {
          year: true,
          title: true,
          bookAuthor: true,
        },
      });

      const existingKeySet = new Set(
        existingRows.map((row) =>
          buildDuplicateKey(row.year, row.title, row.bookAuthor)
        )
      );

      const concurrentDuplicates: string[] = [];
      const insertableRecords: CreateBookInput[] = [];

      for (const rec of records) {
        const key = buildDuplicateKey(
          rec.year ?? null,
          rec.title,
          rec.bookAuthor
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
          title: data.title,
          bookAuthor: data.bookAuthor,
          authorFromCaimif: data.authorFromCaimif ?? null,
          otherAuthors: data.otherAuthors ?? null,
          publisher: data.publisher ?? null,
          indexing: data.indexing ?? null,
          quartile: data.quartile ?? null,
          weblink: data.weblink ?? null,
        }));

        const batchResult = await tx.book.createMany({ data: chunk });
        importedCount += batchResult.count;
      }

      return {
        importedCount,
        concurrentDuplicateKeys: concurrentDuplicates,
      };
    });
  },
};
