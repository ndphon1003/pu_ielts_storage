# IELTS Practice frontend

Angular standalone frontend for one teacher and their students. Includes a landing page, login, role-specific dashboards, exam management, a four-step editor, focus workspace, history, manual grading, results, students and profiles.

The current preview uses local mock data. No MongoDB connection or environment change is needed to try it.

## Structure

```text
frontend/
├── public/                       # Static public assets
├── src/
│   ├── app/
│   │   ├── core/config/          # Shared frontend config access
│   │   ├── app.config.ts         # Angular application providers
│   │   ├── app.routes.ts         # Client routes
│   │   └── app.*                 # Root component files
│   ├── environments/
│   │   ├── environment.ts        # Development build constants
│   │   └── environment.prod.ts   # Production build constants
│   └── styles.scss               # Global styles
├── .env                          # Local convention file, ignored by Git
├── .env.example                  # Safe template for local values
├── angular.json                  # Angular workspace config
└── package.json
```

## Configuration

The local `.env` file documents values used by this app, but Angular browser code uses `src/environments/*` at build time.

Current frontend values:

| Value        | Development                    | Production         |
| ------------ | ------------------------------ | ------------------ |
| App name     | `PU IELTS Storage`             | `PU IELTS Storage` |
| API base URL | `http://localhost:8000/api/v1` | `/api/v1`          |

Use `src/app/core/config/app-config.ts` when application code needs the configured app name or API base URL.

## Run Locally

```powershell
cd frontend
npm install
npm start
```

Open `http://localhost:4200`.

## Build

```powershell
npm run build
```

Production builds replace `environment.ts` with `environment.prod.ts` through `angular.json`.

## Demo accounts

Use **I'm a student** / **I'm a teacher** on the login page, or:

| Role    | Email              | Password     |
| ------- | ------------------ | ------------ |
| Student | student@ielts.test | Practice123! |
| Teacher | teacher@ielts.test | Practice123! |

The profile menu also switches demo roles. Data is shared between these accounts in the same browser and origin. `localhost` and `127.0.0.1` have separate storage.

## Complete workflow

1. As teacher, create an exam, choose skills, add prompts/questions/images/audio, preview and publish.
2. As student, answer questions, save and submit. Answers save automatically after a short pause. The timer records elapsed practice time and does not force submission.
3. As teacher, enter band scores and feedback, then **Save grading**. Unpublished feedback is hidden in the student UI.
4. **Publish result** releases scores and comments. Students can review their answers and practise again.

Grading is manual. Displayed averages summarize teacher-entered bands; they are not automatic answer marking or official IELTS overall scores. Publishing requires a band for every enabled skill. Use **Publish result** to share further edits to a released result.

Exams with attempts cannot be deleted or changed in place. Editing creates a copy with a new exam ID, preserving historical questions and answer mapping. Unpublishing hides an exam from the catalogue while preserving existing attempts.

## Data and media

- `MockPracticeService` persists exams, attempts and profiles in `localStorage` under `ielts-practice-v1`.
- Login stores a demo user ID in `sessionStorage`, or `localStorage` with Remember me.
- `MediaService` stores uploaded images/audio in IndexedDB (`ielts-practice-media`) using stable `media:` references resolved into object URLs for display.
- Images: PNG, JPEG and WebP. Audio: browser-supported audio MIME types. Maximum file size: 25 MB.
- Speaking supports recording and upload. Recording requires microphone permission on localhost or HTTPS, stops after five minutes, and prevents section navigation until saved.
- Reset the demo by clearing this site's local/session storage and IndexedDB in browser developer tools. This removes local edits/uploads; refreshing restores the fixtures.

Sample exams are short practice fixtures, not complete official IELTS papers. The editor starts with four Listening parts, three Reading passages, two Writing tasks and three Speaking parts. Remove empty sections for shorter practice sets. Listening Part 1 includes an original synthetic speech recording; other sample parts explain that the teacher can attach recordings. Illustrations and the Writing chart are local SVG assets.

## Components and future API integration

```text
src/app/
  core/models/       Exam, question, answer, attempt and grading types
  core/services/     PracticeService interface, mock store, auth and media
  core/guards/       Login and role routing guards
  layouts/           Dashboard shell, teacher/student and auth layouts
  shared/components/ Questions, navigation, audio, uploads, timer and dialogs
  shared/ui/         Icons, badges, loading and empty states
  features/          Landing, auth, dashboards, exams/editor, workspace,
                     attempts/results/grading, students and profile
src/styles/          Shared SCSS and responsive page styles
```

`PracticeService` is an injectable interface. `app.config.ts` provides `MockPracticeService`; replace it with an HTTP-backed provider when endpoints are ready. `HttpClient` is configured, and authentication/media live in separate services. The existing `core/config/app-config.ts` supplies the future API base URL.

Exams keep `listening`, `reading`, `writing` and `speaking` objects. Attempts refer directly to `examId`; answers use `answers[skill][questionId]`. There is no assignment layer. `examSections()` converts nested exams into navigable sections. `QuestionRenderer` selects text, single-choice, multiple-choice, essay or audio controls by question type.

When connecting the backend, map these view models to its DTOs, including MongoDB ObjectIds, common-format references, question-type enums and server-managed media URLs. The demo has no real authentication or server authorization: all fixture data is local. Production APIs must enforce roles, ownership, published-result visibility and exam immutability; client guards are a UI convenience.

## Verification

```sh
npm run build
npm run test:unit
npm run test:e2e
```

Browser tests use installed Google Chrome and start Angular if needed. They cover roles/ownership, mobile overflow, save/reload/submit, private grading and result release, the creation wizard with image upload, listening playback, speaking uploads and synthetic recording. The recording test uses Chrome's fake audio device, never your microphone. Screenshots and traces go into ignored `test-results/`.

Unit tests cover persisted answers, submission locking, release validation, historical exam protection and storage-failure rollback.
