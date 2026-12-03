jest.mock("@/lib/api/authFetch", () => ({
  authenticatedFetch: jest.fn(),
}));

import { authenticatedFetch } from "@/lib/api/authFetch";
import { createEvent, fetchEvents, updateEvent } from "@/lib/api/event.api";

const mockAuthFetch = authenticatedFetch as jest.Mock;

describe("event.api client helpers", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("builds filter query strings in fetchEvents", async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: { items: [], pagination: { total: 0, page: 1, limit: 10, totalPages: 1 } },
      }),
    })) as unknown as typeof fetch;

    await fetchEvents({ isRegistrationOpen: true, search: "AI", page: 1, limit: 10 });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/events?isRegistrationOpen=true&search=AI&page=1&limit=10",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("sends FormData via authenticatedFetch on createEvent and updateEvent", async () => {
    const formData = new FormData();
    formData.append("title", "Robotics Expo");

    mockAuthFetch
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ success: true, data: { id: 1, title: "Robotics Expo" } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { id: 1, title: "Robotics Expo v2" } }),
      });

    const created = await createEvent(formData);
    expect(created.id).toBe(1);
    expect(mockAuthFetch).toHaveBeenCalledWith(
      "/api/events",
      expect.objectContaining({ method: "POST", body: formData })
    );

    const updated = await updateEvent(1, formData);
    expect(updated.title).toBe("Robotics Expo v2");
    expect(mockAuthFetch).toHaveBeenCalledWith(
      "/api/events/1",
      expect.objectContaining({ method: "PATCH", body: formData })
    );
  });
});
