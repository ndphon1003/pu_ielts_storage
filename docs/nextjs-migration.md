# Next.js migration (draft)

All application routes are now implemented in React / Next App Router. The production API is implemented using Next.js Node runtime Route Handlers with the existing TypeScript domain services, Mongoose models, seeds and validation. Production uses one process via next start. The legacy Angular and Express source trees have been removed; the app uses a single root Next.js package.

## Compatibility

- Existing MongoDB collection names, schemas and data migration are retained.
- Existing /api/v1 URLs, teacher token, guest invitation and session credentials, and exam IDs remain supported.
- The API receives Web Requests, enforces a 2 MB streamed JSON limit, and keeps upload MIME validation and 25 MB / 500 MB limits. Local and private R2 media reads support byte ranges for listening playback. New recordings carry the session owner, and media access is issued as expiring per-file tickets after teacher or learner authorization.
- New uploads return a same-origin relative path. Existing absolute media URLs are still accepted by exam validation.
- Root .env is the configuration source. Local uploads default to uploads/. If existing media is under backend/uploads, retain that explicit UPLOAD_DIRECTORY setting or copy the files and owner sidecars to uploads/ first. npm run media:migrate copies existing files to R2 without removing the originals.

## Deployment

One Render Web Service, root directory repository root, npm install --include=dev && npm run build, npm start, health check /api/v1/health. Configure MongoDB Atlas, teacher credentials and private R2 bucket credentials as environment variables. Render supplies PORT.

## Remaining acceptance gates

- Verify typecheck, build, original backend integration tests, React browser regression tests and all supported IELTS layouts, recordings and save/reload behavior.
- Add a reproducible lockfile.
- Verify R2 on a real private bucket (CI uses local storage); existing local media must be copied before switching storage. No production account or bucket credentials are configured by this PR.
- Legacy framework source removed after the previous CI run passed; rerun the full checks against the cleanup commit. No main merge yet.
