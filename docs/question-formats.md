# IELTS Academic question formats

Reading and Listening groups store a versioned question format separately from their answer type. The API returns `formatCode` and `formatVersion`; saving an existing draft keeps that format version. Legacy payloads containing only `type` remain accepted. Published exams and student answer IDs retain their existing behavior.

Run `npm run db:init` from the repository root when updating an existing installation. Initialization only inserts missing formats. Summary completion v2 adds Listening support; v1 and exams referencing v1 are preserved.

## Available formats

- Both skills: short answer, single/multiple selection, matching, note/table/flow-chart/summary completion (words or a shared list of options), sentence completion and diagram labelling (words or options).
- Reading: True/False/Not Given, Yes/No/Not Given, matching headings, information, features and sentence endings.
- Listening: form completion (words or options), map and plan labelling (words or options).
- Writing Task 1: bar chart, line graph, pie chart, table, map, process/diagram, mixed visuals and other.
- Writing Task 2: opinion, discussion, advantages/disadvantages, problem/solution, two-part question and other.
- Speaking: Part 1 questions, Part 2 cue card and follow-ups, and Part 3 discussion questions. Part 2 has a 60-second preparation timer and a 120-second recording limit for the cue-card response. Follow-ups keep the regular recording limit. Preparation is optional in practice mode; uploaded recordings are retained as supplied.

## Authoring Reading and Listening

Select **Question format** in each question group. True/False and Yes/No formats create their fixed choices. Matching and completion-with-options formats have a shared choice bank; the same option may be used for more than one question. Individual choice questions retain their own choices.

Select a **Question layout**:

- **Question list**: ordinary questions or matching prompts with one dropdown per question. A static list of all shared options appears above the matching questions for easy reference, including unused or already selected options. Each dropdown lists its available options; choose the empty option to clear an answer. The reference list is not draggable or clickable.
- **Text with gaps**: insert an answer as its question number in brackets, such as `The library opens at [3].` Each question must appear exactly once.
- **Table with gaps**: edit cells visually, add or delete rows and columns, and insert numbered answer slots. The Advanced template still accepts one row per line and columns separated with `|`, for example `Library | [3]`.
- **Flow chart with gaps**: enter one step per line, using question-number gaps where answers belong.
- **Labels on an image**: upload the map/plan/diagram as the first group image, then set each answer's horizontal and vertical position as percentages. Use the group preview to check placement.

For text gaps and shared-choice gaps in text, table and flow-chart layouts, paste a template with consecutive answer numbers starting from the group's first question number. The editor creates the matching questions automatically and preserves existing question IDs and content. Empty trailing questions are removed when leaving the template field; questions with individual prompts or attachments must be removed explicitly. Question numbering and gap references update together as questions are added or removed. Removing a question replaces its gap with an underline. Changing format resets answer choices; review the instructions and template afterward. Incomplete layouts can be saved as drafts, but publication requires every gap or diagram label to refer to exactly one question.

The optional word limit displays a count and warning beside text answers. It does not discard an overlong answer or prevent submission. For matching questions, the teacher authors a shared bank and question prompts side by side; dropdown selections in the preview are sample learner answers, not an answer key. Teachers assess answers and publish scores through the existing grading workflow; criterion-level rubrics remain manual; see the automatic Reading and Listening grading section below.

This is an Academic practice workflow. It does not introduce General Training exam configuration or a full-exam countdown/automatic submission policy.

## Validation

Backend contract tests compare the active Next.js catalogue with every seeded format, test legacy requests, and round-trip each format through parsing and serialization. The MongoDB format test checks migration compatibility, persistence and answer submission for every supported format. Browser tests cover authoring, publication, shared matching choices, inline table answers, image labels, reload persistence, mobile layout and Part 2 timing.

## Formatted passage, instructions and inline completion

Use the formatting toolbar to select headings, bold, italic, underline, lists, alignment and indentation; the source textarea and live preview stay in sync. Insert answer slot chooses the next available number, and the existing `[number]` validation and question IDs are retained. The actual question-group preview renders answer inputs. Optional completion prompt/media settings are collapsed by default. The table and flow chart editors are unchanged. Formatting is opt-in and stored as a restricted text syntax in existing string fields (not HTML); older plain text remains supported. Switching from inline completion to another layout converts its formatting to plain text. No schema migration is needed.

Inline completion inputs stay aligned with the surrounding text and list markers. The per-answer word counter is available on hover; exceeding the word limit highlights the input and shows a warning below the completion group without changing the line layout or blocking submission.

## Learner text highlighting

Reading and Listening workspaces support a non-editing highlight toolbar on modern browsers with CSS Custom Highlight API support. Select text in the passage or questions; H toggles highlighting, R activates remove mode (select only the part to erase), C clears all highlights in the current passage/part, and D returns to normal selection without deleting existing marks. In highlight/remove mode, drag to select text; the toolbar buttons also apply to an existing selection. Shortcuts do not run in answer fields or dialogs. Highlights are private to the current learner session and section and stored in the browser's local storage, so they survive reloads and navigation on the same browser, not another device or cleared browser storage. Teacher previews do not persist highlights. Exam content, answer data and grading are unchanged.

## Automatic Reading and Listening grading

The teacher wizard includes Answer Key after Preview for Reading/Listening exams. Every numbered slot gets a text field or a dropdown using stable option IDs. Separate accepted text alternatives with `|`; comparison ignores letter case and repeated whitespace, not spelling. Multiple-selection answers earn one point per correct selected option, regardless of order. Complete every key before publishing in the wizard. Drafts retain completed key entries; incomplete entries can be re-entered. Existing exams/API clients without a key remain manual. Copy a published exam to add a key without changing existing attempts. Keys are teacher-only and locked with published content. Submission stores raw correct/total and per-question scores, visible immediately; the teacher's manual grading starts with those points. No automatic IELTS band conversion (especially for partial practice sets) or Writing/Speaking grading. Existing feedback publication rules remain unchanged.

After submission, the result page shows each auto-graded skill's raw score and per-answer green check/red cross, the submitted answer and the accepted answer side by side (stacked on narrow screens). Multiple-choice sets are matched without regard to order. Correct answers are copied into the completed attempt's automatic result; active attempts do not receive this snapshot, and learner exam responses never include the exam key. Teacher feedback is still published separately.

## Time limits and tab switches

The optional exam duration is 1–600 minutes for the whole exam. It starts when the invitation is first claimed; the server stores an absolute deadline. Returning to the tab or refreshing does not pause the timer. Once the deadline is reached, the server rejects further edits by finalizing the last saved answers when the learner or teacher accesses the attempt (including the teacher sessions list). Partial multiple-choice responses are accepted for timed-out submissions. No background scheduler is required. Existing exams without a duration remain unlimited. Published duration is locked.

The learner's browser records transitions to hidden visibility while working; the UI warns on return and sends a monotonic count with progress/submit, with a local retry cache. This is a best-effort signal, not proof of cheating: closing the browser, other devices, disabled JavaScript or connectivity can evade detection. It does not record the destination tab, content, or browsing history. Teacher preview and completed attempts are excluded.
