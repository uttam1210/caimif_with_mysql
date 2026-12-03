/** @jest-environment node */

jest.mock("@/server/modules/event/event.repository", () => ({
  eventRepository: {
    findManyPaginated: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock("@/server/utils/storage/s3Storage", () => ({
  uploadMulterFileToS3: jest.fn(),
  deleteFromS3: jest.fn(),
  resolveS3ReadUrl: jest.fn(),
}));

import { eventRepository } from "@/server/modules/event/event.repository";
import { eventService } from "@/server/modules/event/event.service";
import { NotFoundError } from "@/server/utils/errors/AppError";
import {
  deleteFromS3,
  resolveS3ReadUrl,
  uploadMulterFileToS3,
} from "@/server/utils/storage/s3Storage";

const mockRepo = eventRepository as unknown as {
  [K in keyof typeof eventRepository]: jest.Mock;
};
const mockUpload = uploadMulterFileToS3 as jest.Mock;
const mockDelete = deleteFromS3 as jest.Mock;
const mockResolveUrl = resolveS3ReadUrl as jest.Mock;

describe("eventService unit tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("creates an event, uploads its cover image to S3, saves the imageKey, and resolves imageUrl", async () => {
    const now = new Date("2026-12-01T10:00:00.000Z");
    const fakeFile = {
      fieldname: "image",
      originalname: "symposium.png",
      mimetype: "image/png",
      size: 128,
      buffer: Buffer.from("png"),
    } as Express.Multer.File;

    mockUpload.mockResolvedValueOnce("events/123-symposium.png");
    mockRepo.create.mockResolvedValueOnce({
      id: 10,
      title: "AI Summit",
      shortDescription: "Annual summit",
      description: "Full event details",
      image: "events/123-symposium.png",
      startDate: new Date("2026-12-10T09:00:00.000Z"),
      endDate: new Date("2026-12-11T17:00:00.000Z"),
      location: "Sharda University",
      venue: "Auditorium",
      isRegistrationOpen: true,
      createdAt: now,
      updatedAt: now,
    });
    mockResolveUrl.mockResolvedValueOnce("https://cdn.example.com/events/123-symposium.png");

    const dto = await eventService.createEvent({
      fields: {
        title: "AI Summit",
        shortDescription: "Annual summit",
        description: "Full event details",
        startDate: "2026-12-10T09:00:00.000Z",
        endDate: "2026-12-11T17:00:00.000Z",
        location: "Sharda University",
        venue: "Auditorium",
        isRegistrationOpen: "true",
      },
      files: { image: fakeFile },
    });

    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "AI Summit",
        image: "events/123-symposium.png",
      })
    );
    expect(dto.imageKey).toBe("events/123-symposium.png");
    expect(dto.imageUrl).toBe("https://cdn.example.com/events/123-symposium.png");
  });

  it("rolls back the uploaded S3 image if DB persistence fails during createEvent", async () => {
    const fakeFile = {
      fieldname: "image",
      originalname: "banner.png",
      mimetype: "image/png",
      size: 64,
      buffer: Buffer.from("png"),
    } as Express.Multer.File;

    mockUpload.mockResolvedValueOnce("events/rollback-key.png");
    mockRepo.create.mockRejectedValueOnce(new Error("DB write failed"));

    await expect(
      eventService.createEvent({
        fields: {
          title: "AI Summit",
          shortDescription: "Short",
          description: "Desc",
          startDate: "2026-12-10T09:00:00.000Z",
          endDate: "2026-12-11T17:00:00.000Z",
        },
        files: { image: fakeFile },
      })
    ).rejects.toThrow("DB write failed");

    expect(mockDelete).toHaveBeenCalledWith("events/rollback-key.png");
  });

  it("throws NotFoundError when fetching a missing event", async () => {
    mockRepo.findById.mockResolvedValueOnce(null);
    await expect(eventService.getEventById(999)).rejects.toThrow(NotFoundError);
  });
});
