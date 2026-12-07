import { Readable } from "stream";
import type { NextRequest } from "next/server";
import { ValidationError } from "@/server/utils/errors/AppError";

export interface StreamBackedRequest extends Readable {
  headers: Record<string, string>;
  method: string;
}

/**
 * Converts an App Router request body to a Node stream without creating a second,
 * full-size Buffer. Multer can then apply backpressure and its own file limits while
 * the client is still uploading.
 */
export function createStreamBackedRequest(
  request: NextRequest,
  maxBodyBytes: number
): StreamBackedRequest {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const parsedLength = Number(contentLength);
    if (!Number.isSafeInteger(parsedLength) || parsedLength < 0) {
      throw new ValidationError("Request Content-Length header is invalid.");
    }
    if (parsedLength > maxBodyBytes) {
      throw new ValidationError(
        `Request body exceeds the ${Math.floor(maxBodyBytes / (1024 * 1024))} MB limit.`
      );
    }
  }

  if (!request.body) {
    throw new ValidationError("Request body is required.");
  }

  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  // Test clients and Fetch-based runtimes commonly omit Content-Length for a
  // streaming FormData body. `type-is` (used by Multer) needs one of these
  // transport markers to recognize that the stream has a body.
  if (!headers["content-length"] && !headers["transfer-encoding"]) {
    headers["transfer-encoding"] = "chunked";
  }

  const nodeStream = Readable.fromWeb(
    request.body as unknown as import("stream/web").ReadableStream
  ) as StreamBackedRequest;
  nodeStream.headers = headers;
  nodeStream.method = request.method;
  return nodeStream;
}
