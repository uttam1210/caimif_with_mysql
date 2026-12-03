/** @jest-environment node */

jest.mock("@/server/middlewares/adminAuth", () => ({
  requireAdminRole: jest.fn(),
}));

jest.mock("@/server/middlewares/multerUpload", () => ({
  parseMultipartWithMulter: jest.fn(),
}));

jest.mock("@/server/modules/event/event.service", () => ({
  eventService: {
    listEvents: jest.fn(),
    getEventById: jest.fn(),
    createEvent: jest.fn(),
    updateEvent: jest.fn(),
    deleteEvent: jest.fn(),
  },
}));

import { NextRequest } from "next/server";
import { requireAdminRole } from "@/server/middlewares/adminAuth";
import { parseMultipartWithMulter } from "@/server/middlewares/multerUpload";
import { eventController } from "@/server/modules/event/event.controller";
import { eventService } from "@/server/modules/event/event.service";
import {
  ForbiddenError,
  UnauthorizedError,
} from "@/server/utils/errors/AppError";

const mockRequireAdmin = requireAdminRole as jest.Mock;
const mockParseMultipart = parseMultipartWithMulter as jest.Mock;
const mockEventService = eventService as unknown as {
  [K in keyof typeof eventService]: jest.Mock;
};

describe("eventController HTTP boundary tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("lists events with parsed query filters and returns 200 envelope", async () => {
    mockEventService.listEvents.mockResolvedValueOnce({
      items: [],
      pagination: { total: 0, page: 2, limit: 5, totalPages: 1 },
    });

    const req = new NextRequest(
      "http://localhost:3000/api/events?page=2&limit=5&isRegistrationOpen=true"
    );
    const res = await eventController.listEvents(req);
    expect(res.status).toBe(200);
    expect(mockEventService.listEvents).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 2,
        limit: 5,
        isRegistrationOpen: true,
      })
    );
  });

  it("returns 401 when createEvent fails admin authorization", async () => {
    mockRequireAdmin.mockRejectedValueOnce(new UnauthorizedError("Login needed"));
    const req = new NextRequest("http://localhost:3000/api/events", {
      method: "POST",
    });

    const res = await eventController.createEvent(req);
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("creates an event and returns 201 after RBAC and multipart parsing succeed", async () => {
    mockRequireAdmin.mockResolvedValueOnce({ userId: "u1", role: "SecurityAdmin" });
    mockParseMultipart.mockResolvedValueOnce({
      fields: { title: "Hackathon" },
      files: {},
    });
    mockEventService.createEvent.mockResolvedValueOnce({
      id: 42,
      title: "Hackathon",
    });

    const req = new NextRequest("http://localhost:3000/api/events", {
      method: "POST",
    });
    const res = await eventController.createEvent(req);

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.id).toBe(42);
  });

  it("restricts updateEvent and deleteEvent strictly to SecurityAdmin (403 for others)", async () => {
    mockRequireAdmin.mockRejectedValue(
      new ForbiddenError('Role "SubAdmin" is not permitted.')
    );

    const patchReq = new NextRequest("http://localhost:3000/api/events/42", {
      method: "PATCH",
    });
    const patchRes = await eventController.updateEvent(patchReq, "42");
    expect(patchRes.status).toBe(403);
    expect(mockRequireAdmin).toHaveBeenCalledWith(patchReq, ["SecurityAdmin"]);

    const deleteReq = new NextRequest("http://localhost:3000/api/events/42", {
      method: "DELETE",
    });
    const deleteRes = await eventController.deleteEvent(deleteReq, "42");
    expect(deleteRes.status).toBe(403);
    expect(mockRequireAdmin).toHaveBeenCalledWith(deleteReq, ["SecurityAdmin"]);
  });
});
