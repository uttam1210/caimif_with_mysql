/** @jest-environment node */

jest.mock("@/server/modules/team/team.repository", () => ({
  teamRepository: {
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

import { teamRepository } from "@/server/modules/team/team.repository";
import { teamService } from "@/server/modules/team/team.service";
import { ConflictError, ValidationError } from "@/server/utils/errors/AppError";
import {
  deleteFromS3,
  resolveS3ReadUrl,
  uploadMulterFileToS3,
} from "@/server/utils/storage/s3Storage";

const mockRepo = teamRepository as unknown as {
  [K in keyof typeof teamRepository]: jest.Mock;
};
const mockUpload = uploadMulterFileToS3 as jest.Mock;
const mockDelete = deleteFromS3 as jest.Mock;
const mockResolveUrl = resolveS3ReadUrl as jest.Mock;

describe("teamService unit tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("uploads member photo to S3, normalizes JSON arrays, and returns DTO", async () => {
    const now = new Date();
    mockUpload.mockResolvedValueOnce("team/photo-1.jpg");
    mockRepo.create.mockResolvedValueOnce({
      id: "tm-1",
      imageKey: "team/photo-1.jpg",
      category: "PROFESSOR",
      name: "Dr. Meera Nair",
      designation: "Professor",
      about: "Researcher in AI systems.",
      school: "SET",
      department: "CSE",
      email: "meera@sharda.ac.in",
      qualification: "Ph.D.",
      specializations: ["Computer Vision", "Edge AI"],
      certifications: ["AWS ML"],
      areaOfInterest: "Robotics",
      linkedinUrl: "https://www.linkedin.com/in/meera-nair",
      shardaProfileUrl: "https://www.sharda.ac.in/faculty/meera-nair",
      otherUrl: "https://scholar.google.com/citations?user=meera",
      createdAt: now,
      updatedAt: now,
    });
    mockResolveUrl.mockResolvedValueOnce("https://cdn.example.com/team/photo-1.jpg");

    const dto = await teamService.createTeamMember({
      fields: {
        category: "PROFESSOR",
        name: "Dr. Meera Nair",
        designation: "Professor",
        about: "Researcher in AI systems.",
        school: "SET",
        department: "CSE",
        email: "meera@sharda.ac.in",
        qualification: "Ph.D.",
        specializations: JSON.stringify(["Computer Vision", "Edge AI"]),
        certifications: JSON.stringify(["AWS ML"]),
        areaOfInterest: "Robotics",
        linkedinUrl: "https://www.linkedin.com/in/meera-nair",
        shardaProfileUrl: "https://www.sharda.ac.in/faculty/meera-nair",
        otherUrl: "https://scholar.google.com/citations?user=meera",
      },
      files: {
        image: {
          fieldname: "image",
          originalname: "meera.jpg",
          mimetype: "image/jpeg",
          size: 100,
          buffer: Buffer.from("jpg"),
        } as Express.Multer.File,
      },
    });

    expect(dto.imageKey).toBe("team/photo-1.jpg");
    expect(dto.imageUrl).toBe("https://cdn.example.com/team/photo-1.jpg");
    expect(dto.specializations).toEqual(["Computer Vision", "Edge AI"]);
    expect(dto.linkedinUrl).toBe("https://www.linkedin.com/in/meera-nair");
    expect(dto.shardaProfileUrl).toBe(
      "https://www.sharda.ac.in/faculty/meera-nair"
    );
    expect(dto.otherUrl).toBe(
      "https://scholar.google.com/citations?user=meera"
    );
  });

  it("rejects non-HTTP social profile URLs with ValidationError", async () => {
    await expect(
      teamService.createTeamMember({
        fields: {
          category: "PROFESSOR",
          name: "Dr. Invalid URL",
          linkedinUrl: "javascript:alert(1)",
        },
        files: {},
      })
    ).rejects.toThrow(ValidationError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });

  it("rolls back S3 upload and throws ConflictError on duplicate team email", async () => {
    mockUpload.mockResolvedValueOnce("team/orphan.jpg");
    mockRepo.create.mockRejectedValueOnce({ code: "P2002" });

    await expect(
      teamService.createTeamMember({
        fields: {
          category: "PROFESSOR",
          name: "Dr. Duplicate",
          designation: "Professor",
          about: "About text",
          school: "SET",
          department: "CSE",
          email: "dup@sharda.ac.in",
          qualification: "Ph.D.",
          areaOfInterest: "AI",
        },
        files: {
          image: {
            fieldname: "image",
            originalname: "dup.jpg",
            mimetype: "image/jpeg",
            size: 100,
            buffer: Buffer.from("jpg"),
          } as Express.Multer.File,
        },
      })
    ).rejects.toThrow(ConflictError);

    expect(mockDelete).toHaveBeenCalledWith("team/orphan.jpg");
  });
});
