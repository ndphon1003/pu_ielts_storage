# Next.js migration (draft)

All application routes are now implemented in React / Next App Router. The production API is implemented using Next.js Node runtime Route Handlers with the existing TypeScript domain services, Mongoose models, seeds and validation. Production uses one process via next start. The old source is retained temporarily for comparison, not installed or run for the new deployment.

## Compatibility

- Existing MongoDB collection names, schemas and data migration are retained.
- Existing /api/v1 URLs, teacher token, guest invitation and session credentials, and exam IDs remain supported.
- The API receives Web Requests, enforces a 2 MB streamed JSON limit, and keeps upload MIME validation and 25 MB / 500 MB limits. Local media reads support byte ranges for listening playback.
- New uploads return a same-origin relative path. Existing absolute media URLs are still accepted by exam validation.
- Root .env is the configuration source; backend/.env is a compatibility fallback. Old local uploads stay at backend/uploads.

## Deployment

One Render Web Service, root directory repository root, npm install --include=dev && npm run build, npm start, health check /api/v1/health. Configure MongoDB Atlas and teacher credentials as environment variables. Render supplies PORT.

## Remaining acceptance gates

- Verify typecheck, build, original backend integration tests, React browser regression tests and all supported IELTS layouts, recordings and save/reload behavior.
- Add a reproducible lockfile.
- Local uploads remain non-durable on Render Free and the legacy media URLs are not authorization-controlled. Implement durable private media before deploying real learner data.
- Remove legacy Angular/Express source only after parity checks pass. No main merge yet.
