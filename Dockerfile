# koott-f as one image (story 1.3): the Next server with only the files and packages it uses.
#
#   docker build --build-arg NEXT_PUBLIC_API_URL=https://api.example/api \
#     --build-arg KOOTT_GIT_COMMIT=$(git rev-parse HEAD) -t koott-f .
#   npm run check:image -- koott-f
#
# Fixed at build: every NEXT_PUBLIC_* below, because Next writes them into the browser's files.
# So each environment has its own image. All of them are public. Without NEXT_PUBLIC_API_URL the
# build stops. `next build` also asks that API for the pages it draws in advance. Every new container
# starts with those copies, and the first visitor to each page is sent one: as old as the image, and
# without therapists or prices when the API did not answer the build. So build where the API answers,
# and refresh all tags after every start (POST /api/revalidate).
#
# Read when it starts, never in the image: API_INTERNAL_URL (koott-b as this container reaches it,
# with /api), REVALIDATE_SECRET, CONTACT_RELAY_SECRET, CONTACT_TO, RESEND_API_KEY, RESEND_FROM,
# LOG_LEVEL. None is needed to start.
#
# - Runs as uid 1000 and listens on 3000. Health: GET /health.
# - The root file system can be read-only. One folder is written: /app/.next/cache, the resized
#   pictures. Losing it only means resizing them again.
# - node is process 1 and handles SIGTERM itself. It starts no child processes.
# - What goes in is the allow-list in .dockerignore.
#
# To move to a newer Node: change the tag and the digest together, with koott-b's. The digest is
# the multi-platform one (docker buildx imagetools inspect node:<tag>), so amd64 and arm64 build.
FROM node:26.15.1-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS base
WORKDIR /app
# Next reports usage to Vercel unless told not to, while building and while running.
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
# With the development packages: the build needs TypeScript. No package the build needs has an
# install script, so none may run.
RUN npm ci --ignore-scripts --no-audit --no-fund

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_ALLOW_INDEXING
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_DEMO_MEDIA
ARG NEXT_PUBLIC_ENABLE_DEV_PAGES
ARG NEXT_PUBLIC_ERROR_TRACKING
ARG NEXT_PUBLIC_FREE_ASSESSMENT_PSYCHOLOGIST_EMAIL
ARG NEXT_PUBLIC_GA_ENABLED
ARG NEXT_PUBLIC_GA_MEASUREMENT_ID
ARG NEXT_PUBLIC_GOOGLE_ADS_ENABLED
ARG NEXT_PUBLIC_GOOGLE_ADS_ID
ARG NEXT_PUBLIC_GOOGLE_ADS_LABEL
ARG NEXT_PUBLIC_META_PIXEL_ENABLED
ARG NEXT_PUBLIC_META_PIXEL_ID
ARG NEXT_PUBLIC_OPERATIONS_WHATSAPP
ARG NEXT_PUBLIC_POSTHOG_BACKEND_DOMAIN
ARG NEXT_PUBLIC_POSTHOG_KEY
ARG NEXT_PUBLIC_RAZORPAY_KEY_ID
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_SUPABASE_URL
# next.config.mjs: a standalone build, for this image only.
RUN NEXT_OUTPUT=standalone npm run build

FROM base
# HOSTNAME: Docker sets it to the container's id, and Next listens on what it names.
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
RUN install -d -o 1000 -g 1000 .next/cache
# Keeps the owner when a platform mounts an empty volume here (Fargate).
VOLUME /app/.next/cache
# Last, so a new commit rebuilds only this. /health shows its first 7 characters.
ARG KOOTT_GIT_COMMIT=""
ENV KOOTT_GIT_COMMIT=$KOOTT_GIT_COMMIT
LABEL org.opencontainers.image.revision=$KOOTT_GIT_COMMIT
USER 1000:1000
EXPOSE 3000
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --start-interval=2s \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# The base image starts through a shell script; an empty entrypoint runs node directly.
ENTRYPOINT []
CMD ["node", "server.js"]
