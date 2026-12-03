/** @jest-environment node */

jest.mock("@/server/modules/researchDomain/researchDomain.repository", () => ({
  researchDomainRepository: {
    ensureSystemFieldsSeeded: jest.fn(),
    findAllFields: jest.fn(),
    findFieldByName: jest.fn(),
    findFieldById: jest.fn(),
    getNextFieldSortOrder: jest.fn(),
    createField: jest.fn(),
    updateField: jest.fn(),
    deleteField: jest.fn(),
    findAllDomains: jest.fn(),
    findDomainById: jest.fn(),
    createDomain: jest.fn(),
    updateDomain: jest.fn(),
    deleteDomain: jest.fn(),
  },
}));

jest.mock("@/server/utils/storage/s3Storage", () => ({
  uploadMulterFileToS3: jest.fn(),
  deleteFromS3: jest.fn(),
  resolveS3ReadUrl: jest.fn(),
}));

import { researchDomainRepository } from "@/server/modules/researchDomain/researchDomain.repository";
import { researchDomainService } from "@/server/modules/researchDomain/researchDomain.service";
import { ForbiddenError } from "@/server/utils/errors/AppError";
import {
  deleteFromS3,
  resolveS3ReadUrl,
  uploadMulterFileToS3,
} from "@/server/utils/storage/s3Storage";

const mockRepo = researchDomainRepository as unknown as {
  [K in keyof typeof researchDomainRepository]: jest.Mock;
};
const mockUpload = uploadMulterFileToS3 as jest.Mock;
const mockDelete = deleteFromS3 as jest.Mock;
const mockResolveUrl = resolveS3ReadUrl as jest.Mock;

describe("researchDomainService unit tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("prevents renaming core system fields or marking them optional", async () => {
    mockRepo.findFieldById.mockResolvedValue({
      id: "fld-1",
      name: "title",
      label: "Title",
      type: "TEXT",
      required: true,
      placeholder: "",
      description: null,
      isSystem: true,
      sortOrder: 1,
    });

    await expect(
      researchDomainService.updateField("fld-1", { name: "renamedTitle" })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      researchDomainService.updateField("fld-1", { required: false })
    ).rejects.toThrow(ForbiddenError);
  });

  it("uploads cover image and custom file fields to S3 and resolves URLs on createDomain", async () => {
    const now = new Date();
    mockRepo.findAllFields.mockResolvedValue([
      { id: "f1", name: "title", label: "Title", type: "TEXT", required: true, placeholder: "", description: null, isSystem: true, sortOrder: 1 },
      { id: "f2", name: "shortDescription", label: "Short", type: "TEXT", required: true, placeholder: "", description: null, isSystem: true, sortOrder: 2 },
      { id: "f3", name: "description", label: "Desc", type: "TEXTAREA", required: true, placeholder: "", description: null, isSystem: true, sortOrder: 3 },
      { id: "f4", name: "image", label: "Cover", type: "FILE", required: false, placeholder: "", description: null, isSystem: true, sortOrder: 4 },
      { id: "f5", name: "brochure", label: "Brochure", type: "FILE", required: false, placeholder: "", description: null, isSystem: false, sortOrder: 5 },
    ]);

    mockUpload
      .mockResolvedValueOnce("research-domains/cover.png")
      .mockResolvedValueOnce("research-domains/brochure.pdf");

    mockRepo.createDomain.mockResolvedValueOnce({
      id: "dom-1",
      title: "Autonomous Systems",
      shortDescription: "Self-driving & UAV labs",
      description: "Comprehensive lab overview",
      image: "research-domains/cover.png",
      customFields: { brochure: "research-domains/brochure.pdf" },
      createdAt: now,
      updatedAt: now,
    });

    mockResolveUrl
      .mockResolvedValueOnce("https://cdn.example.com/cover.png")
      .mockResolvedValueOnce("https://cdn.example.com/brochure.pdf");

    const dto = await researchDomainService.createDomain({
      fields: {
        title: "Autonomous Systems",
        shortDescription: "Self-driving & UAV labs",
        description: "Comprehensive lab overview",
      },
      files: {
        image: {
          fieldname: "image",
          originalname: "cover.png",
          mimetype: "image/png",
          size: 50,
          buffer: Buffer.from("img"),
        } as Express.Multer.File,
        brochure: {
          fieldname: "brochure",
          originalname: "brochure.pdf",
          mimetype: "application/pdf",
          size: 80,
          buffer: Buffer.from("pdf"),
        } as Express.Multer.File,
      },
    });

    expect(dto.imageKey).toBe("research-domains/cover.png");
    expect(dto.imageUrl).toBe("https://cdn.example.com/cover.png");
    expect(dto.customFileUrls).toEqual({
      brochure: "https://cdn.example.com/brochure.pdf",
    });
  });

  it("cleans up cover image and custom file S3 objects on deleteDomain", async () => {
    const now = new Date();
    mockRepo.findDomainById.mockResolvedValueOnce({
      id: "dom-2",
      title: "Photonics",
      shortDescription: "Short",
      description: "Desc",
      image: "research-domains/cover2.png",
      customFields: { brochure: "research-domains/doc2.pdf", lead: "Dr. Sen" },
      createdAt: now,
      updatedAt: now,
    });

    await researchDomainService.deleteDomain("dom-2");

    expect(mockRepo.deleteDomain).toHaveBeenCalledWith("dom-2");
    expect(mockDelete).toHaveBeenCalledWith("research-domains/cover2.png");
    expect(mockDelete).toHaveBeenCalledWith("research-domains/doc2.pdf");
  });
});
