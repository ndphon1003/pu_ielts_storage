# Next.js migration — phase 4 (draft)

This branch is a transitional implementation, not a completed migration or production-ready release.

## Current changes

- Next.js App Router owns the landing, teacher login, dashboard, exam list, attempt list, invitation claim, session-unavailable, practice workspace, exam preview, grading, learner results and exam editor pages.
- The Next login calls the existing API and preserves the teacher token key and remember-me behavior.
- One Node HTTP server listens on one port. Existing Express API routes run within that same process, with no second HTTP listener. Angular is no longer served or built for deployment; its files remain for parity checks. Existing upload streaming is retained.
- MongoDB schema, collection names, migration logic, existing API contracts, and legacy test suites are unchanged.

## Local preview

Requires Node.js 22+, MongoDB, and the existing backend/.env configuration. From the repository root:

    npm install
    npm run install:legacy
    npm run build
    npm start

Visit http://localhost:8000 unless PORT is configured differently. Use npm run dev for Next development. The original frontend/backend development commands remain available during migration.

The first npm install generates the root package-lock.json; review and commit it before a reproducible production deployment. npm install and the builds have not yet been validated for this branch.

## Render (preview only)

One Node Web Service from the repository root:
- Build: npm install --include=dev && npm run install:legacy && npm run build
- Start: npm start
- Environment: HOST=0.0.0.0, API_V1_PREFIX=/api/v1, MONGODB_URI, MONGODB_DB_NAME, JWT_SECRET, TEACHER_USERNAME, TEACHER_NAME and TEACHER_PASSWORD or TEACHER_PASSWORD_BASE64. Render supplies PORT.
- Health check: /api/v1/health.

Do not use a free Render service for real student recordings or exam uploads until durable, access-controlled media storage is implemented. The existing backend stores media on its local filesystem and serves media by URL. Upload URLs behind HTTPS proxies also require validation. Existing data and secrets must never be committed.

## Remaining migration / acceptance gates

1. Verify exam editor parity and accessibility against existing tests.
2. Verify learner workspace, result page, timer, navigation, and media recording behavior with regression tests. Preserve reload/resume, access restrictions and unsaved-work protection.
3. Verify all supported question layouts, answer mapping, media controls, format validation and accessibility; keep existing 27-format catalog and database compatibility.
4. Port API endpoints and authentication to native Next Route Handlers while retaining server-only services/models and MongoDB initialization. Preserve request body limits, status codes, token checks, range requests and streaming.
5. Move media to durable private storage with authorized access; migrate old references without losing recordings.
6. Run backend unit/integration tests, frontend unit tests, updated Playwright flows against the unified production build, and deployment smoke tests. Verify full parity before removing Angular, Express adapter and legacy package scripts.
7. Generate and commit the root lockfile, configure CI and Render deployment, and only merge after successful regression testing.

The main branch and existing database are unaffected by this draft.
