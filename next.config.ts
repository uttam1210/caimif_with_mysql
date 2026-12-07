import type { NextConfig } from "next";

type RemotePattern = NonNullable<
  NonNullable<NextConfig["images"]>["remotePatterns"]
>[number];

const remotePatterns: RemotePattern[] = [
  { protocol: "https", hostname: "**.amazonaws.com" },
  { protocol: "https", hostname: "**.cloudfront.net" },
];

// Include any custom S3/CDN hostname configured via AWS_S3_PUBLIC_BASE_URL or NEXT_PUBLIC_STORAGE_DOMAIN for next/image.
const customS3BaseUrl =
  process.env.AWS_S3_PUBLIC_BASE_URL?.trim() ||
  process.env.NEXT_PUBLIC_STORAGE_DOMAIN?.trim();
if (customS3BaseUrl) {
  try {
    const parsed = new URL(customS3BaseUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      remotePatterns.push({
        protocol: parsed.protocol.replace(":", "") as "https" | "http",
        hostname: parsed.hostname,
        ...(parsed.port ? { port: parsed.port } : {}),
      });
    }
  } catch {
    // Ignore malformed optional URL at config evaluation time
  }
}

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    remotePatterns,
  },
  // This application has no `use cache` boundaries. Avoid retaining server cache
  // entries and preloading every route module on small EC instances.
  cacheComponents: false,
  experimental: {
    agentFeedback: true,
    proxyClientMaxBodySize: "105mb",
    preloadEntriesOnStart: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
