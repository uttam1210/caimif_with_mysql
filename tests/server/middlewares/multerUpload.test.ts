/** @jest-environment node */

import { NextRequest } from "next/server";
import {
  MAX_UPLOAD_BYTES,
  parseMultipartWithMulter,
} from "@/server/middlewares/multerUpload";
import { ValidationError } from "@/server/utils/errors/AppError";

describe("Multer multipart upload middleware", () => {
  it("enforces a 20 MB maximum file size constant", () => {
    expect(MAX_UPLOAD_BYTES).toBe(20 * 1024 * 1024);
  });

  it("rejects non-multipart requests", async () => {
    const req = new NextRequest("http://localhost:3000/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "Test" }),
    });

    await expect(parseMultipartWithMulter(req)).rejects.toThrow(ValidationError);
  });

  it("parses valid form fields and uploaded image buffers", async () => {
    const form = new FormData();
    form.append("title", "Robotics Workshop");
    form.append(
      "image",
      new File([Buffer.from("png-binary-content")], "banner.png", {
        type: "image/png",
      })
    );

    const req = new NextRequest("http://localhost:3000/api/events", {
      method: "POST",
      body: form,
    });

    const parsed = await parseMultipartWithMulter(req);
    expect(parsed.fields.title).toBe("Robotics Workshop");
    expect(parsed.files.image).toBeDefined();
    expect(parsed.files.image.originalname).toBe("banner.png");
    expect(parsed.files.image.mimetype).toBe("image/png");
    expect(parsed.files.image.size).toBeGreaterThan(0);
  });

  it("rejects disallowed MIME types on cover image uploads", async () => {
    const form = new FormData();
    form.append("title", "Bad Upload");
    form.append(
      "image",
      new File([Buffer.from("plain text")], "notes.txt", {
        type: "text/plain",
      })
    );

    const req = new NextRequest("http://localhost:3000/api/events", {
      method: "POST",
      body: form,
    });

    await expect(parseMultipartWithMulter(req)).rejects.toThrow(
      /Unsupported image format/i
    );
  });

  it("rejects uploaded files larger than 20 MB", async () => {
    const form = new FormData();
    form.append("title", "Oversized Upload");
    const oversizedBuffer = Buffer.alloc(MAX_UPLOAD_BYTES + 1024, 1);
    form.append(
      "image",
      new File([oversizedBuffer], "huge.png", { type: "image/png" })
    );

    const req = new NextRequest("http://localhost:3000/api/events", {
      method: "POST",
      body: form,
    });

    await expect(parseMultipartWithMulter(req)).rejects.toThrow(/20 MB/i);
  });
});
