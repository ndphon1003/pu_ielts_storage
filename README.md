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

Requires Node.js 22+ and MongoDB.

Configure the ignored backend/.env from backend/.env.example. Set MONGODB_URI, MONGODB_DB_NAME, JWT_SECRET (at least 32 bytes), TEACHER_USERNAME, TEACHER_NAME and either TEACHER_PASSWORD_BASE64 or TEACHER_PASSWORD. Base64 is an encoding, not encryption. Keep environment files private.

Backend:

    cd backend
    npm ci
    npm run db:init
    npm run dev

Frontend, in another terminal:

    cd frontend
    npm ci
    npm start

Frontend: http://localhost:4200. Backend: http://localhost:8000/api/v1.
Open /login for the teacher console. Learners receive /join/:token links.

## Data and upgrades

The active collections are:

| Collection | Purpose |
| --- | --- |
| common | Versioned IELTS exam and question formats |
| exams | Exam content and publication state |
| attempts | Invitations, learner identity snapshots, answers, recordings and grading per session |

Database initialization also runs on backend startup. It copies legacy learner details into their attempts and removes obsolete student-based indexes and references. Existing answers, grades and exam IDs are preserved. The previous users collection is left untouched as a legacy archive; the application neither authenticates against it nor creates new users. New databases have only the three collections above.

The session link is single-use for claiming a session. After the claim, the browser receives a separate session credential. Someone opening an already-claimed invitation in another browser cannot read the learner's answers. Clearing browser storage removes the ability to resume that session; the teacher can still review saved work and export a new invitation. Unpublishing an exam blocks unused invitations while keeping started sessions available. Revoking a session blocks both its invitation and its learner credential.

Exam images, Listening media and Speaking recordings are stored in backend/uploads. Keep it on durable storage.

## Validation

    cd backend
    npm run typecheck
    npm test

To run MongoDB integration tests, set RUN_DB_TESTS=1 before npm test. Each test creates and removes only its randomly named test database.

    cd frontend
    npm run build
    npm run test:unit
    npm run test:e2e

See backend/README.md for the API and frontend/README.md for routes. See [IELTS question formats](docs/question-formats.md) for the 27 Reading/Listening formats, structured layouts, Writing categories and Speaking timing.