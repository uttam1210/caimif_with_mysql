/** @jest-environment node */

const mockS3Send = jest.fn();
const mockGetSignedUrl = jest.fn();

jest.mock("@/server/config/s3.config", () => ({
  getS3Config: jest.fn(() => ({
    region: "ap-south-1",
    bucketName: "caimif-test-bucket",
    uploadBasePath:
      process.env.AWS_S3_UPLOAD_PATH?.trim().replace(/^\/+|\/+$/g, "") || undefined,
    publicBaseUrl: process.env.AWS_S3_PUBLIC_BASE_URL?.trim() || undefined,
  })),
  getS3Client: jest.fn(() => ({ send: mockS3Send })),
}));

jest.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: (...args: unknown[]) => mockGetSignedUrl(...args),
}));

import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { ValidationError } from "@/server/utils/errors/AppError";
import {
  deleteFromS3,
  resolveS3ReadUrl,
  uploadMulterFileToS3,
} from "@/server/utils/storage/s3Storage";

describe("S3 storage utility", () => {
  const originalBaseUrl = process.env.AWS_S3_PUBLIC_BASE_URL;
  const originalUploadPath = process.env.AWS_S3_UPLOAD_PATH;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.AWS_S3_PUBLIC_BASE_URL;
    delete process.env.AWS_S3_UPLOAD_PATH;
  });

  afterAll(() => {
    if (originalBaseUrl === undefined) {
      delete process.env.AWS_S3_PUBLIC_BASE_URL;
    } else {
      process.env.AWS_S3_PUBLIC_BASE_URL = originalBaseUrl;
    }
    if (originalUploadPath === undefined) {
      delete process.env.AWS_S3_UPLOAD_PATH;
    } else {
      process.env.AWS_S3_UPLOAD_PATH = originalUploadPath;
    }
  });

  it("uploads a non-empty Multer buffer to S3 and returns a sanitized object key", async () => {
    mockS3Send.mockResolvedValueOnce({});

    const file = {
      fieldname: "image",
      originalname: "My Photo (2026)!.png",
      mimetype: "image/png",
      size: 12,
      buffer: Buffer.from("fake-png-bin"),
    } as Express.Multer.File;

    const key = await uploadMulterFileToS3(file, "events");

    expect(key).toMatch(/^events\/[0-9a-f-]+-My_Photo__2026__.png$/);
    expect(mockS3Send).toHaveBeenCalledTimes(1);
    const sentCommand = mockS3Send.mock.calls[0][0];
    expect(sentCommand).toBeInstanceOf(PutObjectCommand);
    expect(sentCommand.input).toMatchObject({
      Bucket: "caimif-test-bucket",
      Key: key,
      ContentType: "image/png",
    });
  });

  it("rejects empty files before calling S3", async () => {
    const emptyFile = {
      fieldname: "image",
      originalname: "empty.png",
      mimetype: "image/png",
      size: 0,
      buffer: Buffer.alloc(0),
    } as Express.Multer.File;

    await expect(uploadMulterFileToS3(emptyFile, "events/")).rejects.toThrow(
      ValidationError
    );
    expect(mockS3Send).not.toHaveBeenCalled();
  });

  it("resolves URLs via AWS_S3_PUBLIC_BASE_URL when set, or presigned URLs otherwise", async () => {
    expect(await resolveS3ReadUrl(null)).toBeUndefined();
    expect(await resolveS3ReadUrl("/uploads/legacy.png")).toBe("/uploads/legacy.png");
    expect(await resolveS3ReadUrl("https://cdn.example.com/a.png")).toBe(
      "https://cdn.example.com/a.png"
    );

    process.env.AWS_S3_PUBLIC_BASE_URL = "https://cdn.caimif.org///";
    expect(await resolveS3ReadUrl("events/123-banner.png")).toBe(
      "https://cdn.caimif.org/events/123-banner.png"
    );

    delete process.env.AWS_S3_PUBLIC_BASE_URL;
    mockGetSignedUrl.mockResolvedValueOnce("https://s3.presigned.url/asset");
    expect(await resolveS3ReadUrl("events/123-banner.png")).toBe(
      "https://s3.presigned.url/asset"
    );
    expect(mockGetSignedUrl).toHaveBeenCalledTimes(1);
  });

  it("deletes S3 object keys while skipping empty or legacy local/http URLs", async () => {
    await deleteFromS3(undefined);
    await deleteFromS3("/uploads/old.png");
    await deleteFromS3("https://example.com/pic.png");
    expect(mockS3Send).not.toHaveBeenCalled();

    mockS3Send.mockResolvedValueOnce({});
    await deleteFromS3("events/uuid-file.png");
    expect(mockS3Send).toHaveBeenCalledTimes(1);
    expect(mockS3Send.mock.calls[0][0]).toBeInstanceOf(DeleteObjectCommand);
  });

  it("prepends AWS_S3_UPLOAD_PATH cleanly when configured", async () => {
    process.env.AWS_S3_UPLOAD_PATH = "caimif_with_mysql_v1/";
    mockS3Send.mockResolvedValueOnce({});

    const file = {
      fieldname: "image",
      originalname: "agentic_ai.jpg",
      mimetype: "image/jpeg",
      size: 1024,
      buffer: Buffer.from("jpg"),
    } as Express.Multer.File;

    const key = await uploadMulterFileToS3(file, "research-domains/");
    expect(key).toMatch(
      /^caimif_with_mysql_v1\/research-domains\/[0-9a-f-]+-agentic_ai\.jpg$/
    );
  });

  it("bounds S3 object key length to <= 191 chars for VARCHAR(191) columns while preserving extensions", async () => {
    process.env.AWS_S3_UPLOAD_PATH = "caimif_with_mysql_v1_production_prefix/";
    mockS3Send.mockResolvedValueOnce({});

    const file = {
      fieldname: "image",
      originalname: `${"very-long-tool-image-filename-".repeat(4)}.webp`,
      mimetype: "image/webp",
      size: 2048,
      buffer: Buffer.from("webp"),
    } as Express.Multer.File;

    const key = await uploadMulterFileToS3(file, "tools/cm1234567890123456789012/");
    expect(key.length).toBeLessThanOrEqual(191);
    expect(key.endsWith(".webp")).toBe(true);
  });
});
