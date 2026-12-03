/** @jest-environment node */

jest.mock("@/server/modules/featuredResearch/featuredResearch.repository", () => ({
  featuredResearchRepository: {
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

import { featuredResearchRepository } from "@/server/modules/featuredResearch/featuredResearch.repository";
import { featuredResearchService } from "@/server/modules/featuredResearch/featuredResearch.service";
import { ValidationError } from "@/server/utils/errors/AppError";
import {
  deleteFromS3,
  resolveS3ReadUrl,
  uploadMulterFileToS3,
} from "@/server/utils/storage/s3Storage";

const mockRepo = featuredResearchRepository as unknown as {
  [K in keyof typeof featuredResearchRepository]: jest.Mock;
};
const mockUpload = uploadMulterFileToS3 as jest.Mock;
const mockDelete = deleteFromS3 as jest.Mock;
const mockResolveUrl = resolveS3ReadUrl as jest.Mock;

describe("featuredResearchService unit tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("requires an image on create and persists returned S3 imageKey", async () => {
    await expect(
      featuredResearchService.createFeaturedResearch({
        fields: {
          authorName: "Dr. Verma",
          title: "Quantum Sensing",
          description: "Detailed summary",
        },
        files: {},
      })
    ).rejects.toThrow(ValidationError);

    const now = new Date("2026-12-01T00:00:00.000Z");
    const fakeFile = {
      fieldname: "image",
      originalname: "quantum.webp",
      mimetype: "image/webp",
      size: 256,
      buffer: Buffer.from("webp"),
    } as Express.Multer.File;

    mockUpload.mockResolvedValueOnce("featured-research/abc-quantum.webp");
    mockRepo.create.mockResolvedValueOnce({
      id: "fr-1",
      imageKey: "featured-research/abc-quantum.webp",
      authorName: "Dr. Verma",
      title: "Quantum Sensing",
      description: "Detailed summary",
      createdAt: now,
      updatedAt: now,
    });
    mockResolveUrl.mockResolvedValueOnce(
      "https://cdn.example.com/featured-research/abc-quantum.webp"
    );

    const created = await featuredResearchService.createFeaturedResearch({
      fields: {
        authorName: "Dr. Verma",
        title: "Quantum Sensing",
        description: "Detailed summary",
      },
      files: { image: fakeFile },
    });

    expect(created.imageKey).toBe("featured-research/abc-quantum.webp");
    expect(created.imageUrl).toBe(
      "https://cdn.example.com/featured-research/abc-quantum.webp"
    );
  });

  it("cleans up previous S3 asset after replacing featured research image on update", async () => {
    const now = new Date();
    const replacementFile = {
      fieldname: "image",
      originalname: "next.png",
      mimetype: "image/png",
      size: 120,
      buffer: Buffer.from("png"),
    } as Express.Multer.File;

    mockRepo.findById.mockResolvedValueOnce({
      id: "fr-1",
      imageKey: "featured-research/old.png",
      authorName: "Dr. A",
      title: "Old Title",
      description: "Old Desc",
      createdAt: now,
      updatedAt: now,
    });
    mockUpload.mockResolvedValueOnce("featured-research/new.png");
    mockRepo.update.mockResolvedValueOnce({
      id: "fr-1",
      imageKey: "featured-research/new.png",
      authorName: "Dr. A",
      title: "Updated Title",
      description: "Old Desc",
      createdAt: now,
      updatedAt: now,
    });
    mockResolveUrl.mockResolvedValueOnce("https://cdn.example.com/new.png");

    const updated = await featuredResearchService.updateFeaturedResearch("fr-1", {
      fields: { title: "Updated Title" },
      files: { image: replacementFile },
    });

    expect(updated.imageKey).toBe("featured-research/new.png");
    expect(mockDelete).toHaveBeenCalledWith("featured-research/old.png");
  });

  it("allows creating featured research when description is omitted", async () => {
    const now = new Date();
    const fakeFile = {
      fieldname: "image",
      originalname: "poster.webp",
      mimetype: "image/webp",
      size: 256,
      buffer: Buffer.from("webp"),
    } as Express.Multer.File;

    mockUpload.mockResolvedValueOnce("featured-research/poster.webp");
    mockRepo.create.mockResolvedValueOnce({
      id: "fr-2",
      imageKey: "featured-research/poster.webp",
      authorName: "Abhinav Singh",
      title: "Spectral Methods",
      description: "",
      createdAt: now,
      updatedAt: now,
    });
    mockResolveUrl.mockResolvedValueOnce(
      "https://cdn.example.com/featured-research/poster.webp"
    );

    const created = await featuredResearchService.createFeaturedResearch({
      fields: {
        authorName: "Abhinav Singh",
        title: "Spectral Methods",
      },
      files: { image: fakeFile },
    });

    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        authorName: "Abhinav Singh",
        title: "Spectral Methods",
        description: "",
      })
    );
    expect(created.description).toBe("");
  });
});
