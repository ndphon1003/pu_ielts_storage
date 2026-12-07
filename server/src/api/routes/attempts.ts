import { Router } from '../native-router.js';
import { isValidObjectId } from 'mongoose';
import { AttemptModel, parseAttemptUpdate, parseGrading, serializeAttempt } from '../../services/attempt.service.js';
import { requireAuth, requireTeacher } from '../middleware/auth.js';
import { ExamModel } from '../../models/exam.model.js';
import { serializeExams } from '../../services/exam.service.js';
import { gradeAutomatically } from '../../services/auto-grading.js';
import { verifyNewAudioReferences } from '../media-access.js';
import type { Request, Response } from '../native-router.js';

export const attemptRouter = Router();
attemptRouter.use('/attempts', (_request, response, next) => { response.setHeader('Cache-Control', 'no-store'); next(); });
attemptRouter.get('/attempts', requireAuth, requireTeacher, async (_request, response) => {
  const attempts = await AttemptModel.find().sort({ createdAt: -1 });
  response.json({ attempts: attempts.map(attempt => serializeAttempt(attempt, 'TEACHER')) });
});
async function ownedAttempt(request: Request, response: Response) {
  const id = String(request.params.id);
  if (!isValidObjectId(id) || (response.locals.user.role !== 'TEACHER' && response.locals.user._id !== id)) return null;
  return response.locals.user.role === 'TEACHER' ? AttemptModel.findById(id) : response.locals.attempt;
}
attemptRouter.get('/attempts/:id', requireAuth, async (request, response) => {
  const attempt = await ownedAttempt(request, response);
  if (!attempt) { response.status(404).json({ error: 'Session not found' }); return; }
  response.json({ attempt: serializeAttempt(attempt, response.locals.user.role) });
});
for (const action of ['progress', 'submit'] as const) {
  const handler = async (request: Request, response: Response) => {
    if (response.locals.user.role !== 'GUEST') { response.status(403).json({ error: 'Use the learner session link to answer this exam' }); return; }
    const attempt = await ownedAttempt(request, response);
    if (!attempt) { response.status(404).json({ error: 'Session not found' }); return; }
    if (attempt.status !== 'IN_PROGRESS') { response.status(409).json({ error: 'This session can no longer be edited' }); return; }
    try {
      const input = parseAttemptUpdate(request.body);
      await verifyNewAudioReferences(input.answers, attempt);
      attempt.set({ answers: input.answers, elapsedSeconds: input.elapsedSeconds,
        ...(action === 'submit' ? { status: 'SUBMITTED', submittedAt: new Date() } : {}),
      });
      if (action === 'submit') {
        const exam = await ExamModel.findById(attempt.examId).select('+answerKey').orFail();
        const key = exam.get('answerKey');
        if (key && Object.keys(key).length) {
          const {skills, points, feedback} = gradeAutomatically((await serializeExams([exam]))[0], key, input.answers);
          // Mongoose Map cannot cast a null-prototype dictionary; use an actual Map.
          attempt.set('autoResult', {skills, points: Object.fromEntries(Object.entries(points))});
          attempt.set('grading.questionFeedback', new Map(Object.entries(feedback)));
        }
      }
      await attempt.save();
      response.json({ attempt: serializeAttempt(attempt, 'GUEST') });
    } catch (error) { sendInputError(response, error); }
  };
  if (action === 'progress') attemptRouter.put('/attempts/:id/progress', requireAuth, handler);
  else attemptRouter.post('/attempts/:id/submit', requireAuth, handler);
}
attemptRouter.post('/attempts/:id/revoke', requireAuth, requireTeacher, async (request, response) => {
  const attempt = await ownedAttempt(request, response);
  if (!attempt) { response.status(404).json({ error: 'Session not found' }); return; }
  attempt.revokedAt ??= new Date();
  await attempt.save();
  response.json({ attempt: serializeAttempt(attempt, 'TEACHER') });
});
attemptRouter.put('/attempts/:id/grading', requireAuth, requireTeacher, async (request, response) => {
  const attempt = await ownedAttempt(request, response);
  if (!attempt) { response.status(404).json({ error: 'Session not found' }); return; }
  if (!['SUBMITTED', 'GRADED'].includes(attempt.status)) { response.status(409).json({ error: 'Only submitted sessions can be graded' }); return; }
  const publish = request.body?.publish === true;
  if (!publish && attempt.grading?.releasedAt) { response.status(409).json({ error: 'Use Publish result to update released feedback' }); return; }
  try {
    const grading = await parseGrading(request.body, attempt, publish);
    const now = new Date();
    attempt.set({
      grading: { ...grading, gradedBy: response.locals.user.username, gradedAt: now, releasedAt: publish ? now : attempt.grading?.releasedAt ?? null },
      ...(publish ? { status: 'GRADED' } : {}),
    });
    await attempt.save();
    response.json({ attempt: serializeAttempt(attempt, 'TEACHER') });
  } catch (error) { sendInputError(response, error); }
});
function sendInputError(response: Response, error: unknown) {
  const conflict = typeof error === 'object' && error !== null && (('code' in error && error.code === 11000) || ('name' in error && error.name === 'VersionError'));
  response.status(conflict ? 409 : 400).json({ error: error instanceof Error ? error.message : 'Invalid session' });
}
