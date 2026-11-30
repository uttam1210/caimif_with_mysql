import { randomUUID } from "crypto";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { Readable } from "stream";
import multer, { MulterError } from "multer";
import type { NextRequest } from "next/server";
import { ValidationError } from "@/server/utils/errors/AppError";

export const MAX_EXCEL_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB

export type SpreadsheetFileType = "xlsx" | "csv";

const TEMP_IMPORT_ROOT = path.join(os.tmpdir(), "caimif-patent-imports");

const ALLOWED_XLSX_MIME_TYPES = new Set([
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/octet-stream",
]);

const ALLOWED_CSV_MIME_TYPES = new Set([
  "text/csv",
  "application/csv",
  "text/plain",
  // Windows browsers commonly report application/vnd.ms-excel for .csv uploads
  "application/vnd.ms-excel",
  "application/octet-stream",
]);

export interface ParsedExcelUpload {
  tempFilePath: string;
  originalName: string;
  size: number;
  mimeType: string;
  fileType: SpreadsheetFileType;
}

interface MulterDiskRequest extends Readable {
  headers: Record<string, string>;
  method: string;
  file?: Express.Multer.File;
}

const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdir(TEMP_IMPORT_ROOT, { recursive: true })
      .then(() => cb(null, TEMP_IMPORT_ROOT))
      .catch((error: unknown) =>
        cb(
          error instanceof Error
            ? error
            : new Error("Failed to prepare upload directory."),
          TEMP_IMPORT_ROOT
        )
      );
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = ext === ".csv" ? ".csv" : ".xlsx";
    cb(null, `${randomUUID()}${safeExt}`);
  },
});

const excelUpload = multer({
  storage: diskStorage,
  limits: {
    fileSize: MAX_EXCEL_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();

    if (ext === ".xls") {
      cb(
        new ValidationError(
          "Legacy .xls format is not supported by ExcelJS. Please save or export your spreadsheet as .xlsx or .csv."
        )
      );
      return;
    }

    if (ext !== ".xlsx" && ext !== ".csv") {
      cb(new ValidationError("Only .xlsx and .csv files are allowed."));
      return;
    }

    const allowedMimeSet =
      ext === ".csv" ? ALLOWED_CSV_MIME_TYPES : ALLOWED_XLSX_MIME_TYPES;

    if (!allowedMimeSet.has(file.mimetype)) {
      cb(
        new ValidationError(
          `Unsupported file MIME type "${file.mimetype}" for ${ext}. Please upload a valid .xlsx or .csv file.`
        )
      );
      return;
    }

    cb(null, true);
  },
});

const parseSingleExcelFile = excelUpload.single("file");
type MulterReqArg = Parameters<typeof parseSingleExcelFile>[0];
type MulterResArg = Parameters<typeof parseSingleExcelFile>[1];

/**
 * Verifies file signatures on disk:
 * - `.xlsx`: ZIP/OOXML magic header (`PK\x03\x04`)
 * - `.csv`: UTF-8/text content without binary null bytes or ZIP archive signatures
 */
async function assertValidSpreadsheetSignature(
  filePath: string,
  fileType: SpreadsheetFileType
): Promise<void> {
  const handle = await fs.open(filePath, "r");
  try {
    const sample = Buffer.alloc(4096);
    const { bytesRead } = await handle.read(sample, 0, 4096, 0);

    if (fileType === "xlsx") {
      const isZipHeader =
        bytesRead >= 4 &&
        sample[0] === 0x50 &&
        sample[1] === 0x4b &&
        sample[2] === 0x03 &&
        sample[3] === 0x04;

      if (!isZipHeader) {
        throw new ValidationError(
          "The uploaded file does not appear to be a valid .xlsx Excel archive."
        );
      }
      return;
    }

    // CSV validation: reject binary streams or ZIP/XLSX files renamed to .csv
    const isZipHeader =
      bytesRead >= 4 &&
      sample[0] === 0x50 &&
      sample[1] === 0x4b &&
      sample[2] === 0x03 &&
      sample[3] === 0x04;

    if (isZipHeader || sample.subarray(0, bytesRead).includes(0x00)) {
      throw new ValidationError(
        "The uploaded .csv file appears to contain binary data rather than valid CSV text."
      );
    }
  } finally {
    await handle.close();
  }
}

/**
 * Safely deletes a temporary uploaded spreadsheet file without throwing or masking upstream errors.
 */
export async function cleanupTempExcelFile(
  tempFilePath: string | null | undefined
): Promise<void> {
  if (!tempFilePath) {
    return;
  }

  try {
    await fs.unlink(tempFilePath);
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | undefined)?.code;
    if (code !== "ENOENT") {
      console.error("[ExcelUpload] Failed to clean up temporary file:", code ?? "UNKNOWN");
    }
  }
}

/**
 * Streams a `multipart/form-data` `.xlsx` or `.csv` upload through Multer `diskStorage` into an
 * isolated temporary file on disk, validates file presence, extension, MIME type, size (<= 100 MB),
 * and content signature, and cleans up partial files on validation failure.
 */
export async function parseExcelUploadWithMulter(
  request: NextRequest
): Promise<ParsedExcelUpload> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    throw new ValidationError("Request must use multipart/form-data.");
  }

  const bodyBuffer = Buffer.from(await request.arrayBuffer());
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  if (!headers["content-length"] && !headers["transfer-encoding"]) {
    headers["content-length"] = String(bodyBuffer.byteLength);
  }

  const nodeStream = Readable.from(bodyBuffer) as MulterDiskRequest;
  nodeStream.headers = headers;
  nodeStream.method = request.method;

  await new Promise<void>((resolve, reject) => {
    parseSingleExcelFile(
      nodeStream as unknown as MulterReqArg,
      {} as MulterResArg,
      (error: unknown) => {
        if (!error) {
          resolve();
          return;
        }

        if (error instanceof ValidationError) {
          reject(error);
          return;
        }

        if (error instanceof MulterError) {
          if (error.code === "LIMIT_FILE_SIZE") {
            reject(
              new ValidationError("Uploaded file exceeds the 100 MB size limit.")
            );
            return;
          }
          if (error.code === "LIMIT_UNEXPECTED_FILE") {
            reject(
              new ValidationError(
                'Unexpected file field. Upload a single file under the "file" field.'
              )
            );
            return;
          }
          reject(new ValidationError(`File upload error: ${error.message}`));
          return;
        }

        reject(error);
      }
    );
  });

  const uploadedFile = nodeStream.file;
  if (!uploadedFile) {
    throw new ValidationError('Spreadsheet file is required under form field "file".');
  }

  if (uploadedFile.size <= 0) {
    await cleanupTempExcelFile(uploadedFile.path);
    throw new ValidationError("Uploaded file is empty.");
  }

  const ext = path.extname(uploadedFile.originalname || "").toLowerCase();
  const fileType: SpreadsheetFileType = ext === ".csv" ? "csv" : "xlsx";

  try {
    await assertValidSpreadsheetSignature(uploadedFile.path, fileType);
  } catch (error) {
    await cleanupTempExcelFile(uploadedFile.path);
    throw error;
  }

  return {
    tempFilePath: uploadedFile.path,
    originalName: path.basename(uploadedFile.originalname || `spreadsheet.${fileType}`),
    size: uploadedFile.size,
    mimeType: uploadedFile.mimetype,
    fileType,
  };
}
