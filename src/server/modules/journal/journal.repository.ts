import { getPrisma } from "@/server/database/prisma";
import type { Journal, Prisma } from "../../../../prisma/generated/prisma/client";
import type {
  CreateJournalInput,
  ListJournalsQuery,
  UpdateJournalInput,
} from "./journal.types";

/**
 * Builds Prisma `where` filter clauses from validated query parameters,
 * leveraging indexed `year` and `domain` columns before text matching.
 */

function buildJournalWhereClause(
  query: ListJournalsQuery
): Prisma.JournalWhereInput {
  const where: Prisma.JournalWhereInput = {};

  if (query.year !== undefined) {
    where.year = query.year;
  }

  if (query.domain !== undefined) {
    where.domain = query.domain;
  }

  if (query.search !== undefined) {
    where.OR = [
      { title: { contains: query.search } },
      { authorFromCaimif: { contains: query.search } },
      { journalName: { contains: query.search } },
      { publisher: { contains: query.search } },
    ];
  }

  return where;
}

/**
 * Repository encapsulating all Prisma ORM operations for the `Journal` model.
 * Contains zero business logic or HTTP request/response handling.
 */

export const journalRepository = {
  async findManyPaginated(
    query: ListJournalsQuery
  ): Promise<{ items: Journal[]; total: number }> {
    const prisma = getPrisma();
    const where = buildJournalWhereClause(query);
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      prisma.journal.findMany({
        where,
        orderBy: [{ year: "desc" }, { createdAt: "desc" }],
        skip,
        take: query.limit,
      }),
      prisma.journal.count({ where }),
    ]);

    return { items, total };
  },

  async findById(id: string): Promise<Journal | null> {
    const prisma = getPrisma();
    return prisma.journal.findUnique({ where: { id } });
  },

  async create(data: CreateJournalInput): Promise<Journal> {
    const prisma = getPrisma();
    return prisma.journal.create({
      data: {
        year: data.year,
        domain: data.domain,
        title: data.title,
        authorFromCaimif: data.authorFromCaimif,
        otherAuthors: data.otherAuthors ?? null,
        journalName: data.journalName,
        publisher: data.publisher ?? null,
        indexing: data.indexing ?? null,
        quartile: data.quartile ?? null,
        weblink: data.weblink ?? null,
      },
    });
  },

  async update(id: string, data: UpdateJournalInput): Promise<Journal> {
    const prisma = getPrisma();
    return prisma.journal.update({
      where: { id },
      data,
    });
  },

  async delete(id: string): Promise<Journal> {
    const prisma = getPrisma();
    return prisma.journal.delete({ where: { id } });
  },

  /**
   * Fetches lightweight `(year, title, journalName)` signatures for candidate years
   * using the `@@index([year])` index to detect pre-existing journal duplicates.
   */
  async findExistingSignaturesByYears(
    years: number[]
  ): Promise<Array<{ year: number; title: string; journalName: string }>> {
    if (years.length === 0) {
      return [];
    }

    const prisma = getPrisma();
    return prisma.journal.findMany({
      where: {
        year: { in: years },
      },
      select: {
        year: true,
        title: true,
        journalName: true,
      },
    });
  },

  /**
   * Inserts validated journal rows atomically within a Prisma transaction,
   * performing an in-transaction duplicate guard against concurrent writers
   * and batching writes in chunks.
   */
  async createManyTransactional(
    records: CreateJournalInput[],
    buildDuplicateKey: (year: number, title: string, journalName: string) => string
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
        new Set(records.map((rec) => rec.year))
      );

      const existingRows =
        candidateYears.length > 0
          ? await tx.journal.findMany({
              where: {
                year: { in: candidateYears },
              },
              select: {
                year: true,
                title: true,
                journalName: true,
              },
            })
          : [];

      const existingKeySet = new Set(
        existingRows.map((row) =>
          buildDuplicateKey(row.year, row.title, row.journalName)
        )
      );

      const concurrentDuplicates: string[] = [];
      const insertableRecords: CreateJournalInput[] = [];

      for (const rec of records) {
        const key = buildDuplicateKey(rec.year, rec.title, rec.journalName);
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
          year: data.year,
          domain: data.domain,
          title: data.title,
          authorFromCaimif: data.authorFromCaimif,
          otherAuthors: data.otherAuthors ?? null,
          journalName: data.journalName,
          publisher: data.publisher ?? null,
          indexing: data.indexing ?? null,
          quartile: data.quartile ?? null,
          weblink: data.weblink ?? null,
        }));

        const batchResult = await tx.journal.createMany({ data: chunk });
        importedCount += batchResult.count;
      }

      return {
        importedCount,
        concurrentDuplicateKeys: concurrentDuplicates,
      };
    });
  },
};
