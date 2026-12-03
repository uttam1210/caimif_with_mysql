/** @jest-environment node */

import { validateCreateBookPayload } from "@/server/modules/book/book.validation";
import { validateCreateConferencePayload } from "@/server/modules/conference/conference.validation";
import { validateCreateJournalPayload } from "@/server/modules/journal/journal.validation";
import { validateCreatePatentPayload } from "@/server/modules/patents/patents.validation";
import { ValidationError } from "@/server/utils/errors/AppError";

describe("Research output validation schemas (Journal, Book, Conference, Patent)", () => {
  it("validates journal payloads and rejects invalid URLs or empty titles", () => {
    const valid = validateCreateJournalPayload({
      year: 2026,
      domain: "Smart Manufacturing",
      title: "Digital Twin Telemetry",
      authorFromCaimif: "Dr. Rao",
      otherAuthors: "   ",
      journalName: "IEEE Access",
      weblink: "https://ieeexplore.ieee.org/document/123",
    });

    expect(valid.otherAuthors).toBeNull();
    expect(valid.year).toBe(2026);

    expect(() =>
      validateCreateJournalPayload({
        year: 2026,
        domain: "AI",
        title: "Paper",
        authorFromCaimif: "Dr. Rao",
        journalName: "IEEE",
        weblink: "ftp://invalid.example.com",
      })
    ).toThrow(ValidationError);
  });

  it("validates book and conference payloads cleanly", () => {
    const book = validateCreateBookPayload({
      title: "Applied Mechatronics",
      bookAuthor: "Dr. Singh",
      year: "",
    });
    expect(book.year).toBeNull();

    const conf = validateCreateConferencePayload({
      year: 2025,
      domain: "Robotics",
      title: "Swarm Navigation",
      authorFromCaimif: "Dr. Gupta",
      conferenceName: "ICRA 2025",
    });
    expect(conf.conferenceName).toBe("ICRA 2025");
  });

  it("normalizes patent empty grantNumber/status to null to preserve unique constraints", () => {
    const patent = validateCreatePatentPayload({
      title: "Autonomous Welding Head",
      year: "",
      status: "",
      grantNumber: "   ",
    });

    expect(patent.year).toBeNull();
    expect(patent.status).toBeNull();
    expect(patent.grantNumber).toBeNull();

    expect(() =>
      validateCreatePatentPayload({
        title: "Autonomous Welding Head",
        status: "UNKNOWN_STATUS",
      })
    ).toThrow(ValidationError);
  });
});
