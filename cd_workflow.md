# CD Workflow (`caimif_v1` — GitHub Actions)

This document defines the **Continuous Deployment (CD)** GitHub Actions workflow for `caimif_v1`.
To activate it in GitHub, copy the YAML workflow block below into `.github/workflows/cd.yml`.

---

## Deployment Architecture

1. **Trigger & Gate**:
   - Runs automatically only after the `CI Pipeline` workflow succeeds on `main` (`workflow_run`), or manually via `workflow_dispatch` targeting `staging` or `production`.
   - Uses `cancel-in-progress: false` per target environment so active database migrations and container rollouts are never interrupted mid-deployment.
2. **Immutable Container Artifact**:
   - Builds the multi-stage `Dockerfile` once and pushes to GitHub Container Registry (`ghcr.io/<owner>/<repo>`) tagged with `sha-<short>` and `latest` (production).
3. **Database Migrations Before Rollout**:
   - Runs `npx prisma migrate deploy` against the target environment's MySQL/MariaDB database using environment-scoped secrets before switching container traffic.
4. **Zero-Secrets-in-Image Container Rollout & Health Verification**:
   - Pulls the immutable image on the target host over SSH, updates runtime environment variables cleanly, restarts the `caimif_v1` container bound to port `3000`, and verifies HTTP readiness.

---

## GitHub Actions Workflow (`.github/workflows/cd.yml`)

```yaml
name: CD Pipeline

on:
  workflow_run:
    workflows:
      - CI Pipeline
    types:
      - completed
    branches:
      - main
  workflow_dispatch:
    inputs:
      environment:
        description: "Target deployment environment"
        required: true
        default: "staging"
        type: choice
        options:
          - staging
          - production

# Never cancel an in-progress deployment for an environment mid-rollout.
concurrency:
  group: cd-${{ inputs.environment || 'production' }}
  cancel-in-progress: false

permissions:
  contents: read
  packages: write

env:
  REGISTRY: ghcr.io
  IMAGE_NAME: ${{ github.repository }}

jobs:
  resolve-target:
    name: Resolve Deployment Target
    runs-on: ubuntu-latest
    if: >-
      github.event_name == 'workflow_dispatch' ||
      (github.event.workflow_run.conclusion == 'success')
    outputs:
      environment: ${{ steps.set-env.outputs.environment }}
      image_tag: ${{ steps.set-env.outputs.image_tag }}
      source_sha: ${{ steps.set-env.outputs.source_sha }}

    steps:
      - name: Determine environment and source SHA
        id: set-env
        run: |
          if [ "${{ github.event_name }}" = "workflow_dispatch" ]; then
            TARGET_ENV="${{ inputs.environment }}"
            SRC_SHA="${{ github.sha }}"
          else
            TARGET_ENV="production"
            SRC_SHA="${{ github.event.workflow_run.head_sha }}"
          fi
          SHORT_SHA="${SRC_SHA:0:12}"
          echo "environment=${TARGET_ENV}" >> "$GITHUB_OUTPUT"
          echo "source_sha=${SRC_SHA}" >> "$GITHUB_OUTPUT"
          echo "image_tag=sha-${SHORT_SHA}" >> "$GITHUB_OUTPUT"

  build-and-push:
    name: Build & Push Docker Image
    runs-on: ubuntu-latest
    needs: resolve-target
    outputs:
      image_ref: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}:${{ needs.resolve-target.outputs.image_tag }}

    steps:
      - name: Checkout verified commit
        uses: actions/checkout@v4
        with:
          ref: ${{ needs.resolve-target.outputs.source_sha }}

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3

      - name: Log in to GitHub Container Registry (GHCR)
        uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Extract Docker metadata tags
        id: meta
        uses: docker/metadata-action@v5
        with:
          images: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}
          tags: |
            type=raw,value=${{ needs.resolve-target.outputs.image_tag }}
            type=raw,value=latest,enable=${{ needs.resolve-target.outputs.environment == 'production' }}

      - name: Build and push production image
        uses: docker/build-push-action@v6
        with:
          context: .
          file: ./Dockerfile
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  migrate-database:
    name: Run Prisma Database Migrations
    runs-on: ubuntu-latest
    needs: [resolve-target, build-and-push]
    environment: ${{ needs.resolve-target.outputs.environment }}

    steps:
      - name: Checkout verified commit
        uses: actions/checkout@v4
        with:
          ref: ${{ needs.resolve-target.outputs.source_sha }}

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "22"
          cache: "npm"

      - name: Install dependencies
        run: npm ci

      - name: Apply pending Prisma migrations
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
        run: npx prisma migrate deploy

  deploy-container:
    name: Deploy to Target Host
    runs-on: ubuntu-latest
    needs: [resolve-target, build-and-push, migrate-database]
    environment:
      name: ${{ needs.resolve-target.outputs.environment }}
      url: ${{ vars.APP_PUBLIC_URL }}

    steps:
      - name: Deploy container via SSH
        uses: appleboy/ssh-action@v1.2.0
        env:
          TARGET_ENV: ${{ needs.resolve-target.outputs.environment }}
          GHCR_USER: ${{ github.actor }}
          GHCR_TOKEN: ${{ secrets.GHCR_READ_TOKEN || secrets.GITHUB_TOKEN }}
          IMAGE_REF: ${{ needs.build-and-push.outputs.image_ref }}
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
          ACCESS_TOKEN_SECRET: ${{ secrets.ACCESS_TOKEN_SECRET }}
          REFRESH_TOKEN_SECRET: ${{ secrets.REFRESH_TOKEN_SECRET }}
          AWS_REGION: ${{ secrets.AWS_REGION }}
          AWS_S3_BUCKET_NAME: ${{ secrets.AWS_S3_BUCKET_NAME }}
          AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          AWS_S3_PUBLIC_BASE_URL: ${{ secrets.AWS_S3_PUBLIC_BASE_URL }}
        with:
          host: ${{ secrets.DEPLOY_HOST }}
          username: ${{ secrets.DEPLOY_USER }}
          key: ${{ secrets.DEPLOY_SSH_KEY }}
          port: ${{ secrets.DEPLOY_PORT || 22 }}
          envs: >-
            TARGET_ENV,GHCR_USER,GHCR_TOKEN,IMAGE_REF,DATABASE_URL,ACCESS_TOKEN_SECRET,
            REFRESH_TOKEN_SECRET,AWS_REGION,AWS_S3_BUCKET_NAME,AWS_ACCESS_KEY_ID,
            AWS_SECRET_ACCESS_KEY,AWS_S3_PUBLIC_BASE_URL
          script: |
            set -euo pipefail

            echo "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USER" --password-stdin
            docker pull "$IMAGE_REF"

            # Write runtime secrets into a restricted 0600 env file outside the image.
            ENV_FILE="/opt/caimif/.env.${TARGET_ENV}"
            mkdir -p /opt/caimif
            umask 077
            printf '%s\n' \
              "NODE_ENV=production" \
              "DATABASE_URL=${DATABASE_URL}" \
              "ACCESS_TOKEN_SECRET=${ACCESS_TOKEN_SECRET}" \
              "REFRESH_TOKEN_SECRET=${REFRESH_TOKEN_SECRET}" \
              "AWS_REGION=${AWS_REGION}" \
              "AWS_S3_BUCKET_NAME=${AWS_S3_BUCKET_NAME}" \
              "AWS_ACCESS_KEY_ID=${AWS_ACCESS_KEY_ID}" \
              "AWS_SECRET_ACCESS_KEY=${AWS_SECRET_ACCESS_KEY}" \
              "AWS_S3_PUBLIC_BASE_URL=${AWS_S3_PUBLIC_BASE_URL}" \
              > "$ENV_FILE"

            CONTAINER_NAME="caimif_v1_${TARGET_ENV}"
            OLD_IMAGE=$(docker inspect --format='{{.Config.Image}}' "$CONTAINER_NAME" 2>/dev/null || true)

            docker stop "$CONTAINER_NAME" 2>/dev/null || true
            docker rm "$CONTAINER_NAME" 2>/dev/null || true

            docker run -d \
              --name "$CONTAINER_NAME" \
              --restart unless-stopped \
              -p 3000:3000 \
              --env-file "$ENV_FILE" \
              "$IMAGE_REF"

            # Verify the container healthcheck passes within 60 seconds; rollback if unhealthy.
            for i in $(seq 1 12); do
              STATUS=$(docker inspect --format='{{.State.Health.Status}}' "$CONTAINER_NAME" 2>/dev/null || echo "starting")
              if [ "$STATUS" = "healthy" ]; then
                echo "Deployment healthy on image $IMAGE_REF"
                docker image prune -f >/dev/null 2>&1 || true
                exit 0
              fi
              sleep 5
            done

            echo "Health check failed (status: $STATUS); rolling back..."
            if [ -n "$OLD_IMAGE" ]; then
              docker stop "$CONTAINER_NAME" 2>/dev/null || true
              docker rm "$CONTAINER_NAME" 2>/dev/null || true
              docker run -d \
                --name "$CONTAINER_NAME" \
                --restart unless-stopped \
                -p 3000:3000 \
                --env-file "$ENV_FILE" \
                "$OLD_IMAGE"
            fi
            exit 1
```

---

## Required GitHub Environment Secrets & Variables

Configure separate **GitHub Environments** (`staging` and `production`, adding manual **Required reviewers** on `production`) with the following entries:

| Scope | Key | Description |
| --- | --- | --- |
| Secret | `DATABASE_URL` | Target MySQL/MariaDB connection string (`mysql://...`) |
| Secret | `ACCESS_TOKEN_SECRET` | HS256 access token secret (≥ 32 chars, distinct from refresh secret) |
| Secret | `REFRESH_TOKEN_SECRET` | HS256 refresh token secret (≥ 32 chars, distinct from access secret) |
| Secret | `AWS_REGION` | AWS S3 region for media uploads |
| Secret | `AWS_S3_BUCKET_NAME` | Target S3 bucket name |
| Secret | `AWS_ACCESS_KEY_ID` | IAM access key with scoped S3 permissions |
| Secret | `AWS_SECRET_ACCESS_KEY` | IAM secret key |
| Secret | `AWS_S3_PUBLIC_BASE_URL` | Optional CloudFront / public S3 base URL |
| Secret | `DEPLOY_HOST` | Target server hostname or IP |
| Secret | `DEPLOY_USER` | SSH user with Docker privileges |
| Secret | `DEPLOY_SSH_KEY` | Private SSH key for deployment host |
| Secret | `DEPLOY_PORT` | Optional SSH port (defaults to `22`) |
| Secret | `GHCR_READ_TOKEN` | Optional PAT (`read:packages`) if pulling from private GHCR on host |
| Variable | `APP_PUBLIC_URL` | Public URL displayed on GitHub deployment status (e.g., `https://caimif.sharda.ac.in`) |
