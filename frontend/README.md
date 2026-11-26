# Frontend

Angular standalone application with a teacher console and public learner invitation/session routes.

## Routes

| Route | Purpose |
| --- | --- |
| / | Public introduction; directs learners to their invitation and teachers to login |
| /login | Teacher login only |
| /teacher/dashboard | Exam/session overview |
| /teacher/exams | Manage exams and export a private learner link |
| /teacher/exams/new | Create an exam |
| /teacher/exams/:id/edit | Edit a draft or copy a published exam |
| /teacher/exams/:id/preview | Teacher preview |
| /teacher/attempts | Filter sessions by learner, email, exam and state; revoke access |
| /teacher/attempts/:id | View learner details, answers and grading |
| /join/:token | Learner information form, or resume an existing session in the same browser |
| /session/:id | Learner workspace, scoped to its session credential |
| /session/:id/results | Submitted work and released feedback |
| /session-unavailable | Explains missing/revoked access without asking a learner to log in |

Student accounts, student dashboards, a public exam catalogue and editable account-profile pages are removed.

## Workflow

Teacher: log in, upload and publish an exam, then click **Export link** in the exam list. The link is displayed for manual copying and copied to the clipboard when supported. Each export creates a new invitation and a separate record in Learner sessions.

Learner: open the link, enter name and email plus optional phone/class, then click **Start exam**. Answers autosave and survive reloads. The browser keeps the invitation claim key and a separate credential for that session. A lost start response can be retried safely. Reopening the link in the original browser resumes work or opens the submission. Another browser sees that the link has been used and cannot read answers.

Teacher: view each session and its identity snapshot, save private grading, then publish results. Learners can refresh feedback in their result page. To repeat an exam, the teacher exports a new link. **Revoke access** retains saved answers but stops further learner access.

Teacher and learner credentials are stored separately. Opening a learner link while a teacher is logged in still sends the learner session credential for answers and recordings. Teacher API calls always use the teacher credential.

## Development

    npm ci
    npm start
    npm run build
    npm run test:unit
    npm run test:e2e

Development API URL is configured in src/environments/environment.ts. Production uses environment.prod.ts. Browser API state starts empty and is populated from the server; production does not load demo users, demo answers or a local mock database.

Backend configuration holds the only teacher username/password. Nothing in the frontend environment contains teacher credentials.

Browser tests use isolated HTTP fixtures for teacher login, exporting links, learner forms, resume/reload, repeated learner sessions, revocation, private and published grading, native Reading layouts, Listening audio and Speaking Part 2 timing. Backend HTTP/MongoDB tests verify actual access control and persistence.

See ../docs/question-formats.md for structured question authoring.