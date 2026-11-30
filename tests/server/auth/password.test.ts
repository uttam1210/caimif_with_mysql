/** @jest-environment node */

import {
  hashPassword,
  validatePasswordStrength,
  verifyPassword,
} from "@/server/utils/auth/password";
import { ValidationError } from "@/server/utils/errors/AppError";

describe("Argon2id password utilities", () => {
  it("enforces minimum and maximum password length constraints", () => {
    expect(() => validatePasswordStrength("short")).toThrow(ValidationError);
    expect(() => validatePasswordStrength("a".repeat(129))).toThrow(
      ValidationError
    );
    expect(validatePasswordStrength("ValidPass#2026")).toBe("ValidPass#2026");
  });

  it("hashes passwords in PHC Argon2id format and verifies credentials accurately", async () => {
    const hash = await hashPassword("Sharda@2026Strong!");
    expect(hash.startsWith("$argon2id$v=19$")).toBe(true);

    await expect(verifyPassword("Sharda@2026Strong!", hash)).resolves.toBe(true);
    await expect(verifyPassword("WrongPassword!", hash)).resolves.toBe(false);
    await expect(verifyPassword("Sharda@2026Strong!", "not-a-hash")).resolves.toBe(
      false
    );
  });
});
