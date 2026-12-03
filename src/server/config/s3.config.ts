import { createHash } from "crypto";
import { S3Client } from "@aws-sdk/client-s3";

export interface S3Config {
  region: string;
  bucketName: string;
  uploadBasePath?: string;
  publicBaseUrl?: string;
}

const globalForS3 = globalThis as unknown as {
  s3Client?: S3Client;
  s3ClientSignature?: string;
};

/**
 * Strips leading/trailing slashes from an optional S3 base key prefix.
 */
function normalizeUploadBasePath(rawPath: string | undefined): string | undefined {
  const cleaned = rawPath?.trim().replace(/^\/+|\/+$/g, "");
  return cleaned || undefined;
}

/**
 * Validates and returns AWS S3 configuration from environment variables.
 * Supports both canonical `AWS_S3_*` variable names and legacy aliases
 * (`AWS_BUCKET_NAME`, `NEXT_PUBLIC_STORAGE_DOMAIN`, `AWS_S3_UPLOAD_PATH`).
 */
export function getS3Config(): S3Config {
  const region = process.env.AWS_REGION?.trim();
  const bucketName =
    process.env.AWS_S3_BUCKET_NAME?.trim() ||
    process.env.AWS_BUCKET_NAME?.trim();
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();

  if (!region || !bucketName || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "AWS S3 is not configured. Set AWS_REGION, AWS_S3_BUCKET_NAME (or AWS_BUCKET_NAME), AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY in .env."
    );
  }

  return {
    region,
    bucketName,
    uploadBasePath: normalizeUploadBasePath(process.env.AWS_S3_UPLOAD_PATH),
    publicBaseUrl:
      process.env.AWS_S3_PUBLIC_BASE_URL?.trim() ||
      process.env.NEXT_PUBLIC_STORAGE_DOMAIN?.trim() ||
      undefined,
  };
}

/**
 * Returns a cached S3Client instance invalidated automatically if credentials or region change.
 */
export function getS3Client(): S3Client {
  const config = getS3Config();
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID!.trim();
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY!.trim();
  const signature = createHash("sha256")
    .update(`${config.region}\0${accessKeyId}\0${secretAccessKey}`)
    .digest("hex");

  if (!globalForS3.s3Client || globalForS3.s3ClientSignature !== signature) {
    globalForS3.s3Client = new S3Client({
      region: config.region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
    globalForS3.s3ClientSignature = signature;
  }

  return globalForS3.s3Client;
}
