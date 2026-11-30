import { connection } from "next/server";
import { EVENT_MAX_LIMIT } from "@/server/modules/event/event.constants";
import { eventService } from "@/server/modules/event/event.service";
import { TRAINING_MAX_LIMIT } from "@/server/modules/training/training.constants";
import { trainingService } from "@/server/modules/training/training.service";
import type { EventItem, TrainingItem } from "./types";

/**
 * Fetches all `Event` records from Prisma via `eventService` across pages
 * so `/events` stays synchronized with `prisma/models/events.prisma`.
 */
export async function getAllEvents(): Promise<{
  items: EventItem[];
  loadFailed: boolean;
}> {
  // Opt into per-request dynamic rendering under Next.js 16 `cacheComponents`.
  await connection();

  try {
    const firstPage = await eventService.listEvents({
      page: 1,
      limit: EVENT_MAX_LIMIT,
    });

    const allItems: EventItem[] = [...firstPage.items];
    const totalPages = firstPage.pagination.totalPages;

    if (totalPages > 1) {
      const remaining = [];
      for (let page = 2; page <= totalPages; page += 1) {
        remaining.push(
          eventService.listEvents({ page, limit: EVENT_MAX_LIMIT })
        );
      }
      const pages = await Promise.all(remaining);
      for (const pageData of pages) {
        allItems.push(...pageData.items);
      }
    }

    return { items: allItems, loadFailed: false };
  } catch (error: unknown) {
    console.warn(
      "[EventsData] Unable to load events from database:",
      error instanceof Error ? error.message : error
    );
    return { items: [], loadFailed: true };
  }
}

/**
 * Fetches all `Training` records from Prisma via `trainingService` across pages
 * so `/events` stays synchronized with `prisma/models/training.prisma`.
 */
export async function getAllTrainings(): Promise<{
  items: TrainingItem[];
  loadFailed: boolean;
}> {
  // Opt into per-request dynamic rendering under Next.js 16 `cacheComponents`.
  await connection();

  try {
    const firstPage = await trainingService.listTrainings({
      page: 1,
      limit: TRAINING_MAX_LIMIT,
    });

    const allItems: TrainingItem[] = [...firstPage.items];
    const totalPages = firstPage.pagination.totalPages;

    if (totalPages > 1) {
      const remaining = [];
      for (let page = 2; page <= totalPages; page += 1) {
        remaining.push(
          trainingService.listTrainings({ page, limit: TRAINING_MAX_LIMIT })
        );
      }
      const pages = await Promise.all(remaining);
      for (const pageData of pages) {
        allItems.push(...pageData.items);
      }
    }

    return { items: allItems, loadFailed: false };
  } catch (error: unknown) {
    console.warn(
      "[TrainingsData] Unable to load trainings from database:",
      error instanceof Error ? error.message : error
    );
    return { items: [], loadFailed: true };
  }
}
