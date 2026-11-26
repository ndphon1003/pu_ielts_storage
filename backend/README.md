# Backend

Express, TypeScript and Mongoose API for a single environment-configured teacher and invitation-based learner sessions.

## Configuration

Copy .env.example to .env on first setup. Environment variables override values in the file.

| Variable | Purpose |
| --- | --- |
| MONGODB_URI | MongoDB connection |
| MONGODB_DB_NAME | Database name |
| JWT_SECRET | At least 32 bytes; signs teacher credentials and derives guest session credentials |
| TEACHER_USERNAME | The only teacher login name |
| TEACHER_NAME | Display name |
| TEACHER_PASSWORD_BASE64 | Base64-encoded teacher password |
| TEACHER_PASSWORD | Alternative plain password; used when the base64 setting is empty |
| UPLOAD_DIRECTORY | Persistent directory for exam media and recordings |
| BACKEND_CORS_ORIGINS | Comma-separated allowed frontend origins |
| HOST / PORT | API address |

Startup requires configured teacher credentials and a sufficiently long JWT secret. Password verification uses scrypt in memory. No account document, registration endpoint or password-reset database script is used. Change the environment credentials and restart to change the teacher login. Existing teacher JWTs become invalid after a credential change. Changing JWT_SECRET also invalidates learner credentials.

## Start and build

    npm ci
    npm run db:init
    npm run dev

    npm run typecheck
    npm run build
    npm start

Initialization is also performed at startup. It inserts missing formats and performs the idempotent legacy session migration.

## Collections

- common: immutable, versioned exam and question formats.
- exams: Reading, Listening, Writing and Speaking content.
- attempts: one invitation/session per exported link. Holds learner details, token hashes, state, answer maps, timestamps and grading.

There is no UserModel or runtime users collection dependency. The migration reads a pre-existing users collection only to snapshot legacy learner names/emails into attempts. It removes studentId references and related indexes, preserves answers and feedback, and leaves the legacy users collection itself unchanged. A fresh installation creates three collections.

## API

All paths below use /api/v1. Authentication is a Bearer credential.

| Method and path | Access | Behavior |
| --- | --- | --- |
| POST /auth/login | Public | { login, password }; returns the configured teacher identity and an 8-hour JWT |
| GET /auth/me | Teacher | Returns the configured identity |
| GET /exams | Teacher | Lists exams |
| GET /exams/:id | Teacher or owning guest session | Gets one exam |
| POST /exams | Teacher | Creates an exam |
| PUT /exams/:id | Teacher | Updates metadata or draft content |
| DELETE /exams/:id | Teacher | Rejects deletion if sessions exist |
| POST /exams/:id/invitations | Teacher | Published exam only; creates an INVITED attempt and returns its raw token once |
| GET /invitations/:token | Public | Minimal exam title/description/skills and invitation availability; no learner data or answers |
| POST /invitations/:token/start | Public invitation | Claims the invitation with learner details and a random browser clientKey |
| GET /attempts | Teacher | Lists all invitations and learner sessions |
| GET /attempts/:id | Teacher or owning guest | Returns session data; unreleased grading is hidden from guests |
| PUT /attempts/:id/progress | Owning guest | Saves answers and elapsedSeconds while IN_PROGRESS |
| POST /attempts/:id/submit | Owning guest | Saves final answers and submits the session |
| PUT /attempts/:id/grading | Teacher | Saves grading and optionally publishes it |
| POST /attempts/:id/revoke | Teacher | Revokes invitation/session access; retains all data |
| POST /media | Teacher or active guest | Teacher uploads exam media; a guest may upload audio only while IN_PROGRESS |

The old registration, student-management, editable-profile and POST /attempts account-based endpoints are removed.

Start request example:

    {
      "clientKey": "<32 random bytes encoded as unpadded base64url>",
      "learner": {
        "fullName": "Learner name",
        "email": "learner@example.test",
        "phone": "",
        "className": ""
      }
    }

Full name and a valid email are required before claiming. Optional fields are phone and className. The learner snapshot cannot be edited after starting. A browser retries a lost start response with the same clientKey; that returns the same session and credential. Concurrent claims by different client keys allow only one winner. No uniqueness constraint combines an exam and learner email, so separate invitations support repeated attempts by the same learner.

Raw invitation/session credentials are never included in session lists or stored as plaintext in MongoDB. The invitation token alone stops granting session access after it is claimed. Guest credentials are limited to one session and its exam; they cannot list exams, list sessions, authenticate as a teacher, publish grading or access another session.

Session state is INVITED → IN_PROGRESS → SUBMITTED → GRADED. revokedAt is independent of state. Submissions cannot be edited. Teacher grading remains private until explicitly published. Started sessions can finish after an exam is archived; unused invitation links require a published exam.

## Tests

    npm test

Set RUN_DB_TESTS=1 to enable temporary MongoDB tests. Tests cover teacher environment login, credential rotation, invitation claim races, identity validation, same-email separate sessions, ownership, guest media restrictions, save/submit, grading privacy/release, revocation and migration of historical data. Format contract tests cover every Reading/Listening format and legacy payload compatibility.

See ../docs/question-formats.md for format and authoring details.