# PU IELTS Storage

An IELTS Academic practice application for one teacher. The teacher signs in with credentials configured on the backend, uploads exams, and exports a private link for each learner session. Learners do not create accounts or sign in.

## Flow

1. The teacher creates an exam and publishes it.
2. **Export link** creates a new invitation and a separate session record. Share that link with one learner.
3. The learner enters a full name and email, with optional phone and class, before starting.
4. Answers, recordings, elapsed time and submission are saved under that session. Reloading or reopening the original link in the same browser resumes it.
5. The teacher reviews the session, saves private grading and publishes feedback. The learner views the result in the same browser.
6. Export another link for another attempt, including attempts by the same email. Access can be revoked without removing saved work.

Only the teacher has an authenticated account. Teacher credentials are not stored in MongoDB.

## Run locally

One Next.js application (React UI and Node.js Route Handlers) with MongoDB.
Requires Node.js 22+.

Copy root `.env.example` to `.env` and configure database credentials, JWT secret (at least 32 bytes) and teacher credentials. Never commit secrets. The root `.env` is the only local environment file.

    npm ci
    npm run db:init
    npm run dev

Open http://localhost:3000. Teacher login: /login. Learners receive /join/:token links.

Production: `npm ci --include=dev`, `npm run build`, then `npm start`. Render uses one web service; set the same environment variables in the dashboard and configure the health check at /api/v1/health.

## Data and upgrades

The active collections are:

| Collection | Purpose |
| --- | --- |
| common | Versioned IELTS exam and question formats |
| exams | Exam content and publication state |
| attempts | Invitations, learner identity snapshots, answers, recordings and grading per session |

`npm run db:init` (also available as `npm run db:migrate`) creates the three current collections, ensures their schema indexes, and inserts only missing versioned IELTS formats. The same initialization runs when the Next.js API first connects. It does not inspect or modify legacy learner records or remove indexes. Teacher credentials remain in environment variables; no user collection or demo exams are seeded.

Only for an installation upgrading from the old student-account schema: back up the database, stop application traffic, and run `npm run db:migrate:legacy` before starting the updated application. This explicitly copies learner details into legacy attempts and removes obsolete student-based indexes and references. Existing answers, grades, exam IDs and the archived `users` collection are preserved. Do not run this command for a fresh database.

The session link is single-use for claiming a session. After the claim, the browser receives a separate session credential. Someone opening an already-claimed invitation in another browser cannot read the learner's answers. Clearing browser storage removes the ability to resume that session; the teacher can still review saved work and export a new invitation. Unpublishing an exam blocks unused invitations while keeping started sessions available. Revoking a session blocks both its invitation and its learner credential.

Teachers can use **Copy link** in Learner sessions to share the existing private invitation again. New links are reproducible; older hashed-only invitations get a signed alias for the same attempt. This does not reset progress, create another attempt, or allow another browser to read a claimed session. See [Re-copy an existing session link](docs/session-links.md). No database migration is required.

Exam images, Listening media and Speaking recordings use the configured media storage. Local development defaults to `uploads/`; cloud deployment should use private R2 storage. Existing installations: keep `UPLOAD_DIRECTORY=backend/uploads` in the root `.env` if that directory contains your media, or copy all files (including `.owner` sidecars) to `uploads/` before changing the setting. Back up the files and root `.env` before updating. The removed legacy source folders are not required to run Next.js.

## Validation

    npm run typecheck
    npm test
    npm run build
    npx playwright install chromium
    npm run test:e2e

GitHub Actions runs these checks against MongoDB 7 and Chromium using the committed lockfile. Browser tests use local media storage; a private R2 deployment needs separate verification.

Set RUN_DB_TESTS=1 for MongoDB integration tests. Use a separate test MongoDB instance; tests create and remove their own randomly named test database.

For Render Free use a private Cloudflare R2 bucket: set MEDIA_STORAGE=r2 and R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY. Never enable public bucket access. The API issues short-lived scoped media tickets and checks learner ownership. To move existing uploads, configure R2 locally and run npm run media:migrate; originals are retained. R2 deployment has not yet been verified with real credentials. Review the current CI checks and verify your storage configuration before deploying. See [migration status](docs/nextjs-migration.md) and [IELTS question formats](docs/question-formats.md).

### Website theme

Teacher Workspace → Theme settings allows Basic, Christmas or Halloween. The site-wide selection is saved in a singleton `SITE_SETTINGS` record in the existing `common` collection (created on first change). The public read API returns only the theme; the write API requires teacher authentication. Existing open pages refresh the theme on focus/visibility and every 30 seconds while visible. The Basic theme is the fallback for new databases; failed reads do not interrupt exam work. Seasonal styles preserve question and scoring semantics. No migration, new environment variables, or separate collection required.

### Adding a website theme

The single source of truth is `server/src/theme-registry.ts`. Each entry declares its id, name, description, a reusable layout (plain or illustrated), palette/design-token overrides and optional local asset slots (hero, sidebar, header, trim, loading, preview), banner copy and result greeting. Tokens inherit `BASE_TOKENS`. Store new artwork under `public/themes/<id>/`. The shared CSS, ThemeDecoration components, loader, preview, startup bootstrap, provider, API validation and model enum all read the registry. Missing artwork slots fall back to the ordinary study image, standard loading icon or no decoration; no page-specific changes are needed for a theme that fits these shared layouts. Use a readable palette and test desktop/mobile. New theme definitions require a code deploy once; subsequent teacher theme changes require no redeploy. Scores, warning colours and exam behaviour are not theme-specific. A genuinely different layout or new interactive decoration may require extending the shared component once, not duplicating each page.

Optional falling decoration uses the shared `ThemeParticles` component and the registry's `particles` configuration: local SVG tile, tile width/height, duration and opacity. The optional slot is disabled when omitted. Animation uses one fixed, low-opacity, viewport-wide CSS transform layer mounted in the root layout. It covers teacher and learner pages, including active exams, without intercepting input, scrolling or selection. Dialogs remain above it. Reduced-motion preference disables it entirely. Add a different tile to reuse the effect for petals, leaves or confetti.

Learner exam chrome reuses the same sidebar and header artwork as the teacher workspace. The shared result header uses the hero and trim slots; the single global particle layer supplies motion across the entire viewport rather than inside individual decorations. Plain themes keep the ordinary result heading and sidebar layout. Semantic score and warning colours remain independent.
