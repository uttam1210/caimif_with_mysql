/** @jest-environment node */

import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { CSRF_TOKEN_COOKIE_NAME, generateCsrfToken } from "@/server/utils/auth/cookies";
import { signAccessToken } from "@/server/utils/auth/jwt";
import { installTestJwtSecrets } from "../../helpers/testEnv";

describe("Proxy edit/delete SecurityAdmin RBAC enforcement", () => {
  let restoreSecrets: () => void;

  beforeAll(() => {
    restoreSecrets = installTestJwtSecrets();
  });

  afterAll(() => {
    restoreSecrets();
  });

  it("blocks SubAdmin from PATCH, PUT, and DELETE API mutations with 403 while allowing POST", async () => {
    const subToken = await signAccessToken({
      userId: "sub-1",
      role: "SUB_ADMIN",
    });
    const csrf = generateCsrfToken();

    const makeHeaders = () => ({
      authorization: `Bearer ${subToken}`,
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "sec-fetch-site": "same-origin",
      "x-csrf-token": csrf,
      cookie: `${CSRF_TOKEN_COOKIE_NAME}=${csrf}`,
    });

    for (const method of ["PATCH", "PUT", "DELETE"] as const) {
      const req = new NextRequest("http://localhost:3000/api/books/book-1", {
        method,
        headers: makeHeaders(),
      });
      const res = await proxy(req);
      expect(res.status).toBe(403);
    }

    const postReq = new NextRequest("http://localhost:3000/api/books", {
      method: "POST",
      headers: makeHeaders(),
    });
    const postRes = await proxy(postReq);
    expect(postRes.status).toBe(200);
  });

  it("allows SecurityAdmin on PATCH and DELETE API mutations", async () => {
    const secToken = await signAccessToken({
      userId: "sec-1",
      role: "SECURITY_ADMIN",
    });

    for (const method of ["PATCH", "DELETE"] as const) {
      const req = new NextRequest("http://localhost:3000/api/team/tm-1", {
        method,
        headers: {
          authorization: `Bearer ${secToken}`,
        },
      });
      const res = await proxy(req);
      expect(res.status).toBe(200);
    }
  });
});
