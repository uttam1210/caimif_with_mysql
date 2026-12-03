/** @jest-environment node */

jest.mock("@/server/modules/collaboration/collaboration.repository", () => ({
  collaborationRepository: {
    findManyPaginated: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
}));

import { collaborationRepository } from "@/server/modules/collaboration/collaboration.repository";
import { collaborationService } from "@/server/modules/collaboration/collaboration.service";
import { NotFoundError } from "@/server/utils/errors/AppError";

const mockRepo = collaborationRepository as unknown as {
  [K in keyof typeof collaborationRepository]: jest.Mock;
};

describe("collaborationService unit tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("lists paginated collaborations and serializes ISO date strings", async () => {
    const now = new Date("2026-11-15T00:00:00.000Z");
    mockRepo.findManyPaginated.mockResolvedValueOnce({
      items: [
        {
          id: "col-1",
          firstParty: "CAIMIF Sharda University",
          secondParty: "IIT Delhi",
          date: now,
          leadingPerson: "Prof. Kapoor",
          type: "NATIONAL",
          content: "Joint robotics research MoU",
          createdAt: now,
          updatedAt: now,
        },
      ],
      total: 1,
    });

    const res = await collaborationService.listCollaborations({
      page: 1,
      limit: 10,
    });

    expect(res.items).toHaveLength(1);
    expect(res.items[0].date).toBe("2026-11-15T00:00:00.000Z");
    expect(res.pagination.totalPages).toBe(1);
  });

  it("throws NotFoundError when updating or deleting a missing collaboration", async () => {
    mockRepo.findById.mockResolvedValue(null);

    await expect(
      collaborationService.updateCollaboration("missing", {
        firstParty: "CAIMIF",
      })
    ).rejects.toThrow(NotFoundError);

    await expect(
      collaborationService.deleteCollaboration("missing")
    ).rejects.toThrow(NotFoundError);
  });
});
