# Next.js migration status

All application routes are now implemented in React / Next App Router. The production API is implemented using Next.js Node runtime Route Handlers with the existing TypeScript domain services, Mongoose models, seeds and validation. Production uses one process via next start. The legacy Angular and Express source trees have been removed; the app uses a single root Next.js package.

## Compatibility

- The current MongoDB collections (`common`, `exams`, `attempts`) and schemas are retained. Default initialization only creates collections and indexes and seeds missing formats. Historical student-account migration is opt-in via `npm run db:migrate:legacy` after a backup and before serving traffic; it is unnecessary for new installations.
- Existing /api/v1 URLs, teacher token, guest invitation and session credentials, and exam IDs remain supported.
- The API receives Web Requests, enforces a 2 MB streamed JSON limit, and keeps upload MIME validation and 25 MB / 500 MB limits. Local and private R2 media reads support byte ranges for listening playback. New recordings carry the session owner, and media access is issued as expiring per-file tickets after teacher or learner authorization.
- New uploads return a same-origin relative path. Existing absolute media URLs are still accepted by exam validation.
- Root .env is the configuration source. Local uploads default to uploads/. If existing media is under backend/uploads, retain that explicit UPLOAD_DIRECTORY setting or copy the files and owner sidecars to uploads/ first. npm run media:migrate copies existing files to R2 without removing the originals.

## Deployment

One Render Web Service, root directory repository root, npm ci --include=dev && npm run build, npm start, health check /api/v1/health. Configure MongoDB Atlas, teacher credentials and private R2 bucket credentials as environment variables. Render supplies PORT.

## Validation and remaining acceptance gates

- The cleanup commit `7d87735` passed typecheck, unit and MongoDB integration tests, production build and the native Next server smoke test in [CI run 23](https://github.com/ndphon1003/pu_ielts_storage/actions/runs/47150911868). Browser regression tests passed 7/8; the matching drag-and-drop assertion failed.
- The root npm lockfile is recovered from that CI run and committed. CI and Render use `npm ci` for reproducible dependency installs.
- Matching now uses a single dropdown per question instead of drag-and-drop and a duplicate answer field. Browser regression covers choosing, changing, clearing and saving an answer across reload and mobile layout. Check the latest CI before merging.
- Verify R2 on a real private bucket (CI uses local storage); existing local media must be copied before switching storage. No production account or bucket credentials are configured by this PR.
- Back up any existing database and media before upgrading. The Next.js migration was merged in PR #1; check the latest CI for subsequent changes.
