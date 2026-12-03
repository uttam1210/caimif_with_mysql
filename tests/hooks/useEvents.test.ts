jest.mock("@/lib/api/event.api", () => ({
  fetchEvents: jest.fn(),
  createEvent: jest.fn(),
  updateEvent: jest.fn(),
  deleteEvent: jest.fn(),
}));

import { act, renderHook, waitFor } from "@testing-library/react";
import { useEvents } from "@/hooks/useEvents";
import {
  createEvent,
  deleteEvent,
  fetchEvents,
} from "@/lib/api/event.api";

const mockFetchEvents = fetchEvents as jest.Mock;
const mockCreateEvent = createEvent as jest.Mock;
const mockDeleteEvent = deleteEvent as jest.Mock;

describe("useEvents custom hook", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("loads initial events and updates state on create and delete", async () => {
    const initialEvent = {
      id: 1,
      title: "IoT Conclave",
      shortDescription: "Short",
      description: "Desc",
      startDate: "2026-12-05T00:00:00.000Z",
      endDate: "2026-12-06T00:00:00.000Z",
      isRegistrationOpen: true,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };

    mockFetchEvents.mockResolvedValueOnce({
      items: [initialEvent],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    const { result } = renderHook(() => useEvents("SecurityAdmin"));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.events).toHaveLength(1);
    expect(result.current.pagination.total).toBe(1);

    const newEvent = { ...initialEvent, id: 2, title: "Drone Demo" };
    mockCreateEvent.mockResolvedValueOnce(newEvent);

    await act(async () => {
      await result.current.createEvent(new FormData());
    });

    expect(result.current.events.map((e) => e.id)).toEqual([2, 1]);
    expect(result.current.pagination.total).toBe(2);

    mockDeleteEvent.mockResolvedValueOnce({ id: 1 });
    await act(async () => {
      await result.current.deleteEvent(1);
    });

    expect(result.current.events.map((e) => e.id)).toEqual([2]);
    expect(result.current.pagination.total).toBe(1);
  });

  it("surfaces loadError when initial fetch fails", async () => {
    mockFetchEvents.mockRejectedValueOnce(new Error("Network down"));

    const { result } = renderHook(() => useEvents("SubAdmin"));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.loadError).toBe("Network down");
  });
});
