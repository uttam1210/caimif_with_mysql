/** @jest-environment node */

import { getS3Client, getS3Config } from "@/server/config/s3.config";

describe("s3.config environment resolution", () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.AWS_REGION;
    delete process.env.AWS_S3_BUCKET_NAME;
    delete process.env.AWS_BUCKET_NAME;
    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
    delete process.env.AWS_S3_PUBLIC_BASE_URL;
    delete process.env.NEXT_PUBLIC_STORAGE_DOMAIN;
    delete process.env.AWS_S3_UPLOAD_PATH;
  });

  afterAll(() => {
    process.env = savedEnv;
  });

  it("supports AWS_BUCKET_NAME, AWS_S3_UPLOAD_PATH, and NEXT_PUBLIC_STORAGE_DOMAIN aliases", () => {
    process.env.AWS_REGION = " ap-south-1 ";
    process.env.AWS_BUCKET_NAME = "sharda-hospital";
    process.env.AWS_ACCESS_KEY_ID = " AKIA_TEST ";
    process.env.AWS_SECRET_ACCESS_KEY = " SECRET_TEST ";
    process.env.AWS_S3_UPLOAD_PATH = "/caimif_with_mysql_v1/";
    process.env.NEXT_PUBLIC_STORAGE_DOMAIN = "https://dz3qkrtht6vki.cloudfront.net/";

    expect(getS3Config()).toEqual({
      region: "ap-south-1",
      bucketName: "sharda-hospital",
      uploadBasePath: "caimif_with_mysql_v1",
      publicBaseUrl: "https://dz3qkrtht6vki.cloudfront.net/",
    });
  });

  it("prefers canonical AWS_S3_BUCKET_NAME and AWS_S3_PUBLIC_BASE_URL when both are set", () => {
    process.env.AWS_REGION = "ap-south-1";
    process.env.AWS_S3_BUCKET_NAME = "canonical-bucket";
    process.env.AWS_BUCKET_NAME = "legacy-bucket";
    process.env.AWS_ACCESS_KEY_ID = "AKIA_TEST";
    process.env.AWS_SECRET_ACCESS_KEY = "SECRET_TEST";
    process.env.AWS_S3_PUBLIC_BASE_URL = "https://cdn.example.com";
    process.env.NEXT_PUBLIC_STORAGE_DOMAIN = "https://other.example.com";

    expect(getS3Config()).toEqual({
      region: "ap-south-1",
      bucketName: "canonical-bucket",
      uploadBasePath: undefined,
      publicBaseUrl: "https://cdn.example.com",
    });
  });

  it("throws an explicit configuration error when bucket or credentials are missing", () => {
    process.env.AWS_REGION = "ap-south-1";
    process.env.AWS_ACCESS_KEY_ID = "AKIA_TEST";
    process.env.AWS_SECRET_ACCESS_KEY = "SECRET_TEST";

    expect(() => getS3Config()).toThrow(/AWS S3 is not configured/i);
  });

  it("refreshes the cached S3Client when credentials or region change", () => {
    process.env.AWS_REGION = "ap-south-1";
    process.env.AWS_BUCKET_NAME = "bucket-a";
    process.env.AWS_ACCESS_KEY_ID = "AKIA_ONE";
    process.env.AWS_SECRET_ACCESS_KEY = "SECRET_ONE";

    const firstClient = getS3Client();
    expect(getS3Client()).toBe(firstClient);

    process.env.AWS_ACCESS_KEY_ID = "AKIA_TWO";
    const secondClient = getS3Client();
    expect(secondClient).not.toBe(firstClient);
  });
});
