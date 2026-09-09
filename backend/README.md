# Backend

Express 5 API written in TypeScript for the PU IELTS Storage project.

## Structure

```text
backend/
|-- src/
|   |-- api/routes/health.ts              # HTTP route handler
|   |-- services/health.service.ts        # Business logic
|   |-- repositories/health.repository.ts # Data access
|   |-- core/config.ts                   # Environment settings
|   |-- core/database.ts                 # Mongoose connection
|   |-- models/                          # users, common, exams, attempts
|   |-- seeds/common.seed.ts             # Versioned IELTS formats
|   |-- scripts/init-database.ts         # Collections, indexes, and seed command
|   |-- app.ts                           # Express app, CORS, and routes
|   `-- server.ts                        # HTTP server entry point
|-- .env.example                         # Safe environment template
|-- package.json                         # Dependencies and npm scripts
|-- package-lock.json                    # Locked dependency versions
`-- tsconfig.json                        # TypeScript build configuration
```

Requests follow `route -> service -> repository -> data source`. Keep HTTP input
and output in routes, business rules in services, and data access in repositories.
The app is exported separately from the server so importing it does not open a port.

## Run Locally

Requires Node.js 22 or newer, npm, and a running MongoDB server.

```powershell
cd backend
npm ci
Copy-Item .env.example .env
npm run db:init
npm run dev
```

Copy the environment template only on initial setup. `npm run dev` restarts the
server when TypeScript source files change.

## Configuration

Settings load from `backend/.env` using `dotenv`; existing process environment
variables take precedence. All variables have defaults, so `.env` is optional.

| Variable | Purpose | Default |
| --- | --- | --- |
| `APP_NAME` | API display name | `PU IELTS Storage API` |
| `APP_ENV` | Environment returned by the root endpoint | `NODE_ENV`, or `development` |
| `NODE_ENV` | Express runtime environment | `development` |
| `HOST` | Listen address; use `0.0.0.0` for containers | `127.0.0.1` |
| `PORT` | HTTP port (1-65535) | `8000` |
| `API_V1_PREFIX` | Non-root path for versioned API routes | `/api/v1` |
| `BACKEND_CORS_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:4200` |
| `MONGODB_URI` | MongoDB server connection string | `mongodb://127.0.0.1:27017` |
| `MONGODB_DB_NAME` | Application database name (overrides URI database) | `pu_ielts_storage` |

Use explicit origins for CORS; credentials are enabled. The former Python `DEBUG`
setting is no longer used.

## MongoDB / Mongoose

Mongoose is the MongoDB ODM used by this backend. The default connection targets
the local MongoDB server on port 27017. A standalone server is sufficient; the
models and initialization script do not require transactions or a replica set.

You do not need to manually create a database in Compass. With MongoDB running,
`npm run db:init` creates the configured database's four collections and indexes,
then inserts IELTS Academic v2 and 20 question formats into `common`. Running it
again preserves existing data and existing format versions. No user accounts,
passwords, exams, or attempts are seeded.

### Updating an existing database

From `backend/`, run:

```powershell
npm run db:migrate
```

`db:migrate` and `db:init` run the same repeatable initialization script. An
existing `IELTS_ACADEMIC` v1 document is preserved exactly, and v2 is inserted
with its own `_id`. Existing exams keep their original `formatId`; the command
prints the v2 `formatId` to use when creating new exams. Repeated runs do not
create duplicate versions or overwrite existing config. On a fresh database,
only the current v2 exam format is seeded.

To look up the latest format in application code, include the discriminator and
sort explicitly rather than relying on `findOne({ code })` insertion order:

```typescript
const format = await ExamFormatModel
  .findOne({ code: 'IELTS_ACADEMIC' })
  .sort({ version: -1 })
  .orFail();
```

Academic v2 includes:

| Skill | Format metadata |
| --- | --- |
| Listening | 4 parts, 10 questions per part, 40 total; `approximateTimeSeconds: 1800` |
| Reading | 3 passages, 40 total questions; 3600-second time limit |
| Writing | 2 tasks, 3600-second shared time limit; Task 1: 150 words / suggested 1200 seconds; Task 2: 250 words / suggested 2400 seconds |
| Speaking | Suggested total 660–840 seconds; Part 1: 240–300; Part 2: 180–240; Part 3: 240–300 |

Speaking Part 2 still includes 60 seconds of preparation and a 120-second limit
for the long turn. Its suggested total includes preparation, the long turn, and
follow-up questions. Suggested Speaking ranges and approximate Listening timing
are descriptive; they are not automatic timers or submission deadlines. No extra
paper/computer transfer/checking time is assumed. Recording playback rules remain
a future per-exam practice setting.

Timing references: [IELTS Listening](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-listening)
and [IELTS Speaking](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking).

The schema requires the added fields for Academic v2 while continuing to read and
validate v1 documents without injecting new defaults into their historic config.

The HTTP server waits for MongoDB to connect before listening and disconnects on
shutdown. Startup does not seed data or build indexes; run `db:init` on initial
setup. Importing a model alone does not connect or create collections.

| Collection | Model exports | Purpose |
| --- | --- | --- |
| `users` | `UserModel` | TEACHER/STUDENT accounts; unique normalized email, at most one teacher |
| `common` | `CommonModel`, `ExamFormatModel`, `QuestionFormatModel` | Two typed format variants stored in one collection |
| `exams` | `ExamModel` | Four skill objects with embedded parts, passages, tasks, prompts, and question IDs |
| `attempts` | `AttemptModel` | Exam/student references, answer maps, and manual grading |

Model exports are available from `src/models/index.ts`. TypeScript types are
inferred from the schemas. The format models use Mongoose discriminators with
`type: EXAM_FORMAT` or `type: QUESTION_FORMAT`; neither creates another collection.

`common` contains shared timing, task requirements, answer types, and fixed
options. Each exam references its exam format; each Listening/Reading question
group references a question format. Content-specific options belong to the
question or group. Resolution order is question options, group options, then
format options. Writing tasks accept text and Speaking prompts accept audio.

The four exam skill objects default to `null`, allowing exercises for individual
skills. A published exercise must contain at least one question/task. Format
counts describe a full IELTS test; the models also allow smaller practice sets.
Question `numbers` hold printed numbers, including multi-answer items such as
`[11, 12]`. Question IDs are generated UUID strings and remain stable when loaded
or reordered. Cue-card bullet points are guidance, not independent questions.

Answers are Mongoose maps keyed by those question/task IDs. Use `.set()` to track
changes; JSON output converts maps to ordinary objects:

```typescript
import { AttemptModel } from './models/index.js';

// examId, studentId, and questionId are IDs validated by your service layer.
const attempt = await AttemptModel.create({ examId, studentId });
attempt.answers!.reading.set(questionId, { text: 'library' });
await attempt.save();

attempt.status = 'SUBMITTED';
attempt.submittedAt = new Date();
await attempt.save();
```

Use `Model.create()` or load a document and call `.save()` for application writes.
Save hooks check referenced formats/users/exams, answer IDs, skill/answer types,
option IDs, and grading references. They also lock published exam content and
submitted answers. `updateOne`, `findOneAndUpdate`, `insertMany`, `bulkWrite`, and
direct MongoDB writes bypass these save hooks and must not be used for these
application workflows. Optimistic concurrency detects conflicting document saves.

Format configs are immutable after creation; create a new document with an
incremented version to change one. Duplicate a published exam into a new document
to edit its content. Each retry creates a new attempt with the same exam/student
references. No assignment collection is needed.

`grading` stores manual question feedback, skill scores, grader, and release time.
The future API must enforce TEACHER/STUDENT authorization and omit grading from
student responses until `releasedAt` is set. These models do not implement login,
password hashing, upload endpoints, automatic marking, or access control.
Supply an already hashed password to `passwordHash`; it is excluded from normal
queries and JSON serialization. Files remain outside MongoDB; the models store
their paths/URLs. Prefer permanent storage keys/paths over expiring signed URLs.

## Tests

```powershell
npm run typecheck
npm test
```

The default tests validate schemas and answer mapping without MongoDB. To also
run persistence/index tests against your MongoDB server:

```powershell
$env:RUN_DB_TESTS = '1'
npm test
Remove-Item Env:RUN_DB_TESTS
```

The database test uses a random `pu_ielts_storage_test_*` database and removes only
that database afterward. It does not write to the application database.

## Check and Build

```powershell
npm run typecheck
npm run build
npm start
```

The build emits JavaScript into `dist/`; `npm start` runs `dist/server.js`.
Set `NODE_ENV=production` and `APP_ENV=production` in the deployment environment.

## Endpoints

- `GET /`: returns the API status message and environment.
- `GET /api/v1/health`: returns `{ "status": "ok" }`.

The default base URL remains `http://localhost:8000`, matching the Angular
development configuration. Express does not generate FastAPI's `/docs` or
`/openapi.json` endpoints; this starter does not include Swagger documentation.
