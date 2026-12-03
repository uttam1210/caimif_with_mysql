/** @jest-environment node */

jest.mock("@/server/middlewares/adminAuth", () => ({
  requireAdminRole: jest.fn(),
}));

jest.mock("@/server/modules/contact/contact.service", () => ({
  contactService: {
    listInquiries: jest.fn(),
    createInquiry: jest.fn(),
    deleteInquiry: jest.fn(),
  },
}));

import { NextRequest } from "next/server";
import { requireAdminRole } from "@/server/middlewares/adminAuth";
import { contactController } from "@/server/modules/contact/contact.controller";
import { contactService } from "@/server/modules/contact/contact.service";

const mockRequireAdmin = requireAdminRole as jest.Mock;
const mockContactService = contactService as unknown as {
  [K in keyof typeof contactService]: jest.Mock;
};

describe("contactController HTTP boundary tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("rejects malformed JSON on createInquiry with 400 VALIDATION_ERROR", async () => {
    const req = new NextRequest("http://localhost:3000/api/contact-inquiries", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bad-json",
    });

    const res = await contactController.createInquiry(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("submits valid public inquiry and returns 201 without requiring admin auth", async () => {
    mockContactService.createInquiry.mockResolvedValueOnce({
      id: "inq-1",
      name: "Priya",
      email: "priya@example.com",
      subject: "Collaboration",
      message: "We would like to partner on an industrial robotics project.",
      createdAt: "2026-12-01T00:00:00.000Z",
    });

    const req = new NextRequest("http://localhost:3000/api/contact-inquiries", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Priya",
        email: "priya@example.com",
        subject: "Collaboration",
        message: "We would like to partner on an industrial robotics project.",
      }),
    });

    const res = await contactController.createInquiry(req);
    expect(res.status).toBe(201);
    expect(mockRequireAdmin).not.toHaveBeenCalled();
  });

  it("requires admin authorization when listing inquiries", async () => {
    mockRequireAdmin.mockResolvedValueOnce({ userId: "admin-1", role: "SubAdmin" });
    mockContactService.listInquiries.mockResolvedValueOnce({
      items: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    const req = new NextRequest("http://localhost:3000/api/contact-inquiries");
    const res = await contactController.listInquiries(req);

    expect(res.status).toBe(200);
    expect(mockRequireAdmin).toHaveBeenCalledWith(req, ["SecurityAdmin", "SubAdmin"]);
  });

  it("restricts deleteInquiry strictly to SecurityAdmin", async () => {
    mockRequireAdmin.mockResolvedValueOnce({
      userId: "sec-1",
      role: "SecurityAdmin",
    });
    mockContactService.deleteInquiry.mockResolvedValueOnce(undefined);

    const req = new NextRequest(
      "http://localhost:3000/api/contact-inquiries/inq-1",
      { method: "DELETE" }
    );
    const res = await contactController.deleteInquiry(req, "inq-1");

    expect(res.status).toBe(200);
    expect(mockRequireAdmin).toHaveBeenCalledWith(req, ["SecurityAdmin"]);
  });
});
