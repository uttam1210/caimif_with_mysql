# CI Workflow (`caimif_v1` — GitHub Actions)

This document defines the **Continuous Integration (CI)** GitHub Actions workflow for `caimif_v1`.
To activate it in GitHub, copy the YAML workflow block below into `.github/workflows/ci.yml`.

---

## Pipeline Overview

| Stage / Job | Purpose | Commands / Actions |
| --- | --- | --- |
| **1. Install Dependencies** | Deterministic clean install on Node 22 with npm cache | `actions/setup-node@v4` (`22`), `npm ci` |
| **2. Prisma Validate & Generate** | Validate `prisma/` multi-file schema and generate `./prisma/generated/prisma` client | `npx prisma validate`, `npx prisma generate` |
| **3. Type Check & Lint** | Enforce strict TypeScript and Next.js ESLint rules | `npx tsc --noEmit`, `npm run lint` |
| **4. Modular Jest Suite** | Execute all unit, integration, ExcelJS, auth, CSRF, and UI component tests | `npm test` (`tests/**/*.test.{ts,tsx}`) |
| **5. Production Next.js Build** | Verify App Router SSR/client compilation succeeds cleanly | `npm run build` |
| **6. Docker Image Verification** | Verify multi-stage Linux container build (`Dockerfile`) without pushing | `docker/build-push-action@v6` (`push: false`) |

> [!NOTE]
> `prisma.config.ts` reads `process.env["DATABASE_URL"]` during `prisma generate` and `prisma validate`.
> CI provides a scoped, non-sensitive dummy `DATABASE_URL` so schema generation, Jest tests, and builds run cleanly with **zero external MySQL/S3 dependencies or real secrets**.

---

## GitHub Actions Workflow (`.github/workflows/ci.yml`)

```yaml
name: CI Pipeline

on:
  push:
    branches:
      - main
      - develop
  pull_request:
    branches:
      - main
      - develop
  workflow_dispatch:

# Cancel redundant in-flight CI runs when new commits arrive on the same PR/branch.
concurrency:
  group: ci-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

permissions:
  contents: read

env:
  NODE_VERSION: "22"
  NEXT_TELEMETRY_DISABLED: "1"
  # Scoped dummy URL required by prisma.config.ts for generate/validate/build.
  # Real database credentials are never needed or exposed in CI.
  DATABASE_URL: "mysql://ci:ci@localhost:3306/caimif_ci"

jobs:
  quality-and-tests:
    name: Validate, Lint, Typecheck & Jest
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: "npm"

      - name: Install dependencies
        run: npm ci

      - name: Validate Prisma schema
        run: npx prisma validate

      - name: Generate Prisma client
        run: npx prisma generate

      - name: Run TypeScript type check
        run: npx tsc --noEmit

      - name: Run ESLint
        run: npm run lint

      - name: Run modular Jest test suite
        run: npm test -- --ci --coverage

      - name: Upload Jest coverage artifact
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: jest-coverage-report
          path: coverage/
          retention-days: 7
          if-no-files-found: ignore

  next-build-check:
    name: Next.js Production Build
    runs-on: ubuntu-latest
    needs: quality-and-tests

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: "npm"

      - name: Install dependencies
        run: npm ci

      - name: Generate Prisma client
        run: npx prisma generate

      - name: Build Next.js application
        run: npm run build

  docker-build-check:
    name: Docker Image Build Verification
    runs-on: ubuntu-latest
    needs: quality-and-tests

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3

      - name: Verify production Dockerfile builds
        uses: docker/build-push-action@v6
        with:
          context: .
          file: ./Dockerfile
          push: false
          tags: caimif-v1:ci-${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max
```

---

## Recommended Branch Protection Rules (`main`)

1. Enable **Require status checks to pass before merging**:
   - `Validate, Lint, Typecheck & Jest`
   - `Next.js Production Build`
   - `Docker Image Build Verification`
2. Enable **Require branches to be up to date before merging**.
3. Disallow direct force-pushes to `main`.
