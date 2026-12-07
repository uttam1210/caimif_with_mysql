import { existsSync } from "node:fs";
import path from "node:path";

const buildFiles = [
  ".next/BUILD_ID",
  ".next/required-server-files.json",
  ".next/server/preview-props.json",
];

const missingFiles = buildFiles.filter((file) => !existsSync(path.join(process.cwd(), file)));

if (missingFiles.length > 0) {
  throw new Error(
    `Production build is incomplete in ${process.cwd()}. Missing: ${missingFiles.join(
      ", "
    )}. Run \"npm run build\" from this directory before starting PM2.`
  );
}
