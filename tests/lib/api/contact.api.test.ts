jest.mock("@/lib/api/authFetch", () => ({
  authenticatedFetch: jest.fn(),
}));

import { authenticatedFetch } from "@/lib/api/authFetch";
import {
  createContactInquiry,
  deleteContactInquiry,
  fetchContactInquiries,
} from "@/lib/api/contact.api";

const mockAuthFetch = authenticatedFetch as jest.Mock;

describe("contact.api client helpers", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("submits public inquiry JSON via fetch and unwraps saved record", async () => {
    const savedRecord = {
      id: "inq-1",
      name: "Ananya",
      email: "ananya@example.com",
      subject: "Inquiry",
      message: "Need details about training.",
      createdAt: "2026-12-01T00:00:00.000Z",
    };

    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 201,
      json: async () => ({ success: true, data: savedRecord }),
    })) as unknown as typeof fetch;

    const result = await createContactInquiry({
      name: "Ananya",
      email: "ananya@example.com",
      subject: "Inquiry",
      message: "Need details about training.",
    });

    expect(result).toEqual(savedRecord);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/contact-inquiries",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("passes query parameters to authenticatedFetch on fetchContactInquiries", async () => {
    mockAuthFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: { items: [], pagination: { total: 0, page: 2, limit: 10, totalPages: 1 } },
      }),
    });

    await fetchContactInquiries({ search: "lab", page: 2, limit: 10 });
    expect(mockAuthFetch).toHaveBeenCalledWith(
      "/api/contact-inquiries?search=lab&page=2&limit=10",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("throws descriptive error when deleteContactInquiry receives an API error", async () => {
    mockAuthFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({
        success: false,
        error: { message: "Contact inquiry not found." },
      }),
    });

    await expect(deleteContactInquiry("bad-id")).rejects.toThrow(
      "Contact inquiry not found."
    );
  });
});
