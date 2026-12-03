/** @jest-environment node */

jest.mock("@/server/modules/training/training.repository", () => ({
  trainingRepository: {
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

import { trainingRepository } from "@/server/modules/training/training.repository";
import { trainingService } from "@/server/modules/training/training.service";
import {
  deleteFromS3,
  resolveS3ReadUrl,
  uploadMulterFileToS3,
} from "@/server/utils/storage/s3Storage";

const mockRepo = trainingRepository as unknown as {
  [K in keyof typeof trainingRepository]: jest.Mock;
};
const mockUpload = uploadMulterFileToS3 as jest.Mock;
const mockDelete = deleteFromS3 as jest.Mock;
const mockResolveUrl = resolveS3ReadUrl as jest.Mock;

describe("trainingService unit tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("creates a training record with S3 cover image and resolves imageUrl", async () => {
    const now = new Date();
    mockUpload.mockResolvedValueOnce("trainings/t-banner.png");
    mockRepo.create.mockResolvedValueOnce({
      id: 5,
      title: "PLC Automation Bootcamp",
      shortDescription: "Hands-on industrial PLC training",
      description: "Full curriculum details",
      image: "trainings/t-banner.png",
      startDate: new Date("2026-12-15T09:00:00.000Z"),
      endDate: new Date("2026-12-17T17:00:00.000Z"),
      isRegistrationOpen: true,
      createdAt: now,
      updatedAt: now,
    });
    mockResolveUrl.mockResolvedValueOnce(
      "https://cdn.example.com/trainings/t-banner.png"
    );

    const dto = await trainingService.createTraining({
      fields: {
        title: "PLC Automation Bootcamp",
        shortDescription: "Hands-on industrial PLC training",
        description: "Full curriculum details",
        startDate: "2026-12-15T09:00:00.000Z",
        endDate: "2026-12-17T17:00:00.000Z",
        isRegistrationOpen: "true",
      },
      files: {
        image: {
          fieldname: "image",
          originalname: "t-banner.png",
          mimetype: "image/png",
          size: 64,
          buffer: Buffer.from("png"),
        } as Express.Multer.File,
      },
    });

    expect(dto.imageKey).toBe("trainings/t-banner.png");
    expect(dto.imageUrl).toBe("https://cdn.example.com/trainings/t-banner.png");
  });

  it("deletes training record and removes its S3 cover image", async () => {
    const now = new Date();
    mockRepo.findById.mockResolvedValueOnce({
      id: 5,
      title: "Bootcamp",
      shortDescription: "Short",
      description: "Desc",
      image: "trainings/old.png",
      startDate: now,
      endDate: now,
      isRegistrationOpen: false,
      createdAt: now,
      updatedAt: now,
    });

    await trainingService.deleteTraining(5);
    expect(mockRepo.delete).toHaveBeenCalledWith(5);
    expect(mockDelete).toHaveBeenCalledWith("trainings/old.png");
  });
});
