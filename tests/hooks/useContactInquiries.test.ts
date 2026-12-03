jest.mock("@/lib/api/contact.api", () => ({
  fetchContactInquiries: jest.fn(),
  deleteContactInquiry: jest.fn(),
}));

import { act, renderHook, waitFor } from "@testing-library/react";
import { useContactInquiries } from "@/hooks/useContactInquiries";
import {
  deleteContactInquiry,
  fetchContactInquiries,
} from "@/lib/api/contact.api";

const mockFetchInquiries = fetchContactInquiries as jest.Mock;
const mockDeleteInquiry = deleteContactInquiry as jest.Mock;

describe("useContactInquiries custom hook", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("fetches inquiries on mount and removes deleted items from state", async () => {
    mockFetchInquiries.mockResolvedValueOnce({
      items: [
        {
          id: "c-1",
          name: "Rohan",
          email: "rohan@example.com",
          subject: "MoU Query",
          message: "Details about collaboration",
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      ],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    const { result } = renderHook(() => useContactInquiries("SecurityAdmin"));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.items).toHaveLength(1);

    mockDeleteInquiry.mockResolvedValueOnce({ id: "c-1" });
    await act(async () => {
      await result.current.deleteInquiry("c-1");
    });

    expect(result.current.items).toHaveLength(0);
    expect(result.current.pagination.total).toBe(0);
  });
});
