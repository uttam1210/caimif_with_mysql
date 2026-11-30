export const TEST_ACCESS_SECRET = "caimif-ci-access-secret-minimum-32-bytes-key";
export const TEST_REFRESH_SECRET = "caimif-ci-refresh-secret-minimum-32-bytes-key";

/**
 * Installs deterministic in-memory JWT signing secrets for the duration of a test suite
 * and returns a cleanup callback that restores previous environment values.
 */
export function installTestJwtSecrets(): () => void {
  const originalAccess = process.env.ACCESS_TOKEN_SECRET;
  const originalRefresh = process.env.REFRESH_TOKEN_SECRET;

  process.env.ACCESS_TOKEN_SECRET = TEST_ACCESS_SECRET;
  process.env.REFRESH_TOKEN_SECRET = TEST_REFRESH_SECRET;

  return () => {
    if (originalAccess === undefined) {
      delete process.env.ACCESS_TOKEN_SECRET;
    } else {
      process.env.ACCESS_TOKEN_SECRET = originalAccess;
    }

    if (originalRefresh === undefined) {
      delete process.env.REFRESH_TOKEN_SECRET;
    } else {
      process.env.REFRESH_TOKEN_SECRET = originalRefresh;
    }
  };
}
