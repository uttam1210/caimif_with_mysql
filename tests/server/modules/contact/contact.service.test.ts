/** @jest-environment node */

jest.mock("@/server/modules/contact/contact.repository", () => ({
  contactRepository: {
    findManyPaginated: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  },
}));

import { contactRepository } from "@/server/modules/contact/contact.repository";
import { contactService } from "@/server/modules/contact/contact.service";
import { NotFoundError } from "@/server/utils/errors/AppError";

const mockRepo = contactRepository as unknown as {
  [K in keyof typeof contactRepository]: jest.Mock;
};

describe("contactService unit tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("creates and lists contact inquiries with pagination metadata", async () => {
    const now = new Date("2026-12-01T08:00:00.000Z");
    mockRepo.create.mockResolvedValueOnce({
      id: "inq-1",
      name: "Aarav Sharma",
      email: "aarav@example.com",
      subject: "Lab Visit",
      message: "Interested in 3D printing facility visit.",
      createdAt: now,
    });

    const created = await contactService.createInquiry({
      name: "Aarav Sharma",
      email: "aarav@example.com",
      subject: "Lab Visit",
      message: "Interested in 3D printing facility visit.",
    });

    expect(created.id).toBe("inq-1");
    expect(created.createdAt).toBe("2026-12-01T08:00:00.000Z");

    mockRepo.findManyPaginated.mockResolvedValueOnce({
      items: [
        {
          id: "inq-1",
          name: "Aarav Sharma",
          email: "aarav@example.com",
          subject: "Lab Visit",
          message: "Interested in 3D printing facility visit.",
          createdAt: now,
        },
      ],
      total: 1,
    });

    const list = await contactService.listInquiries({ page: 1, limit: 20 });
    expect(list.items).toHaveLength(1);
    expect(list.pagination.total).toBe(1);
  });

  it("throws NotFoundError when deleting an inquiry that does not exist", async () => {
    mockRepo.findById.mockResolvedValueOnce(null);
    await expect(contactService.deleteInquiry("missing")).rejects.toThrow(
      NotFoundError
    );
  });
});
