/** @jest-environment node */

import {
  validateCreateUserPayload,
  validateListUsersQuery,
  validateLoginPayload,
} from "@/server/modules/auth/auth.validation";
import {
  validateCreateBookPayload,
  validateListBooksQuery,
  validateUpdateBookPayload,
} from "@/server/modules/book/book.validation";
import {
  parseEventId,
  validateCreateEventMultipart,
  validateListEventsQuery,
} from "@/server/modules/event/event.validation";
import { MAX_UPLOAD_BYTES } from "@/server/middlewares/multerUpload";
import { validateCreateFeaturedResearchMultipart } from "@/server/modules/featuredResearch/featuredResearch.validation";
import {
  parseTrainingId,
  validateCreateTrainingMultipart,
  validateListTrainingsQuery,
} from "@/server/modules/training/training.validation";
import { ValidationError } from "@/server/utils/errors/AppError";

describe("Domain payload & query validation schemas", () => {
  it("validates auth login, user creation role mapping, and user listing queries", () => {
    const login = validateLoginPayload({
      email: "  Admin@Sharda.ac.in ",
      password: "Password123",
    });
    expect(login.email).toBe("admin@sharda.ac.in");

    expect(() =>
      validateLoginPayload({ email: "not-an-email", password: "x" })
    ).toThrow(ValidationError);

    const created = validateCreateUserPayload({
      name: "Security Admin",
      email: "sec@sharda.ac.in",
      password: "StrongPassword123",
      role: "SecurityAdmin",
    });
    expect(created.role).toBe("SECURITY_ADMIN");
    expect(created.status).toBe("ACTIVE");

    const listQuery = validateListUsersQuery(
      new URLSearchParams("role=SubAdmin&page=2&limit=10")
    );
    expect(listQuery.role).toBe("SUB_ADMIN");
    expect(listQuery.page).toBe(2);
    expect(listQuery.limit).toBe(10);
  });

  it("validates Book payloads, URLs, years, and query parameters", () => {
    const validBook = validateCreateBookPayload({
      title: "Applied AI Systems",
      bookAuthor: "Dr. A. Sharma",
      year: 2026,
      domain: "Artificial Intelligence",
      weblink: "https://example.org/books/ai",
      publisher: "",
    });
    expect(validBook.publisher).toBeNull();
    expect(validBook.year).toBe(2026);

    const listQuery = validateListBooksQuery(
      new URLSearchParams("year=2026&domain=AI&page=2&limit=15")
    );
    expect(listQuery.year).toBe(2026);
    expect(listQuery.domain).toBe("AI");
    expect(listQuery.page).toBe(2);
    expect(listQuery.limit).toBe(15);

    expect(() =>
      validateListBooksQuery(new URLSearchParams("year=1500"))
    ).toThrow(ValidationError);
    expect(() =>
      validateCreateBookPayload({
        title: "Book",
        bookAuthor: "Author",
        weblink: "javascript:alert(1)",
      })
    ).toThrow(ValidationError);
    expect(() => validateUpdateBookPayload({})).toThrow(ValidationError);
  });

  it("validates Event and Training multipart payloads including date ordering", () => {
    const eventInput = validateCreateEventMultipart({
      fields: {
        title: "CAIMIF Symposium 2026",
        shortDescription: "Annual research showcase",
        description: "Full symposium details.",
        startDate: "2026-11-24T09:00:00.000Z",
        endDate: "2026-11-26T17:00:00.000Z",
        location: "Greater Noida",
        venue: "Auditorium 1",
        isRegistrationOpen: "true",
      },
      files: {},
    });
    expect(eventInput.isRegistrationOpen).toBe(true);
    expect(parseEventId("7")).toBe(7);
    expect(
      validateListEventsQuery(new URLSearchParams("isRegistrationOpen=false"))
        .isRegistrationOpen
    ).toBe(false);

    expect(() =>
      validateCreateTrainingMultipart({
        fields: {
          title: "ML Workshop",
          description: "Hands-on training",
          startDate: "2026-12-10",
          endDate: "2026-12-08",
        },
        files: {},
      })
    ).toThrow(ValidationError);

    expect(parseTrainingId("12")).toBe(12);
    expect(
      validateListTrainingsQuery(new URLSearchParams("page=3&limit=5")).page
    ).toBe(3);

    expect(MAX_UPLOAD_BYTES).toBe(20 * 1024 * 1024);
    expect(() =>
      validateCreateFeaturedResearchMultipart({
        fields: {
          title: "Nanomaterials Breakthrough",
          authorName: "Dr. R. Sharma",
          description: "Summary of findings.",
        },
        files: {},
      })
    ).toThrow(ValidationError);
  });
});
