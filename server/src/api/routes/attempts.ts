import { Router } from '../native-router.js';
import { isValidObjectId } from 'mongoose';
import { AttemptModel, parseAttemptUpdate, parseGrading, serializeAttempt } from '../../services/attempt.service.js';
import { requireAuth, requireTeacher } from '../middleware/auth.js';
import { ExamModel } from '../../models/exam.model.js';
import { serializeExams } from '../../services/exam.service.js';
import { gradeAutomatically } from '../../services/auto-grading.js';
import { verifyNewAudioReferences } from '../media-access.js';
import type { Request, Response } from '../native-router.js';

type AttemptDocument = InstanceType<typeof AttemptModel>;
const expired = (attempt: AttemptDocument, now = Date.now()) => attempt.status === 'IN_PROGRESS' && !!attempt.deadlineAt && attempt.deadlineAt.getTime() <= now;
async function finish(attempt: AttemptDocument, timedOut: boolean, now: Date) {
  const exam = await ExamModel.findById(attempt.examId).select('+answerKey').orFail();
  const key = exam.get('answerKey');
  if (key && Object.keys(key).length) {
    const answers = attempt.toJSON().answers as unknown as Record<string, Record<string, unknown>>;
    const {skills, points, feedback} = gradeAutomatically((await serializeExams([exam]))[0], key, answers);
    attempt.set('autoResult', {skills, points: Object.fromEntries(Object.entries(points))});
    attempt.set('grading.questionFeedback', new Map(Object.entries(feedback)));
  }
  attempt.set({status:'SUBMITTED', timedOut, submittedAt:timedOut ? attempt.deadlineAt : now});
  if (attempt.deadlineAt && attempt.startedAt) {
    attempt.elapsedSeconds = Math.max(0, Math.floor((Math.min(now.getTime(), attempt.deadlineAt.getTime()) - attempt.startedAt.getTime()) / 1000));
  }
  await attempt.save();
  return attempt;
}
async function finalizeExpired(attempt: AttemptDocument) {
  if (!expired(attempt)) return attempt;
  try { return await finish(attempt, true, new Date()); }
  catch (error) {
    if (error instanceof Error && error.name === 'VersionError') {
      const current = await AttemptModel.findById(attempt._id).orFail();
      if (!expired(current)) return current;
      return await finish(current, true, new Date());
    }
    throw error;
  }
}
export const attemptRouter = Router();
attemptRouter.use('/attempts', (_request, response, next) => { response.setHeader('Cache-Control', 'no-store'); next(); });
attemptRouter.get('/attempts', requireAuth, requireTeacher, async (_request, response) => {
  const attempts = await AttemptModel.find().sort({ createdAt: -1 });
  const finalized = await Promise.all(attempts.map(finalizeExpired));
  response.json({ attempts: finalized.map(attempt => serializeAttempt(attempt, 'TEACHER')) });
});
async function ownedAttempt(request: Request, response: Response) {
  const id = String(request.params.id);
  if (!isValidObjectId(id) || (response.locals.user.role !== 'TEACHER' && response.locals.user._id !== id)) return null;
  return response.locals.user.role === 'TEACHER' ? AttemptModel.findById(id) : response.locals.attempt;
}
attemptRouter.get('/attempts/:id', requireAuth, async (request, response) => {
  const attempt = await ownedAttempt(request, response);
  if (!attempt) { response.status(404).json({ error: 'Session not found' }); return; }
  response.json({ attempt: serializeAttempt(await finalizeExpired(attempt), response.locals.user.role), serverNow: new Date().toISOString() });
});
for (const action of ['progress', 'submit'] as const) {
  const handler = async (request: Request, response: Response) => {
    if (response.locals.user.role !== 'GUEST') { response.status(403).json({ error: 'Use the learner session link to answer this exam' }); return; }
    const attempt = await ownedAttempt(request, response);
    if (!attempt) { response.status(404).json({ error: 'Session not found' }); return; }
    if (attempt.status !== 'IN_PROGRESS') { response.status(409).json({ error: 'This session can no longer be edited' }); return; }
    try {
      const receivedAt = new Date();
      if (expired(attempt, receivedAt.getTime())) {
        response.json({ attempt: serializeAttempt(await finalizeExpired(attempt), 'GUEST'), serverNow: new Date().toISOString() }); return;
      }
      const input = parseAttemptUpdate(request.body);
      await verifyNewAudioReferences(input.answers, attempt);
      const elapsedSeconds = attempt.deadlineAt && attempt.startedAt
        ? Math.max(0, Math.floor((receivedAt.getTime() - attempt.startedAt.getTime()) / 1000))
        : Math.max(attempt.elapsedSeconds ?? 0, input.elapsedSeconds);
      attempt.set({ answers: input.answers, elapsedSeconds, tabSwitchCount: Math.max(attempt.tabSwitchCount ?? 0, input.tabSwitchCount ?? 0) });
      if (action === 'submit') await finish(attempt, false, receivedAt);
      else await attempt.save();
      response.json({ attempt: serializeAttempt(attempt, 'GUEST'), serverNow: new Date().toISOString() });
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
  let attempt = await ownedAttempt(request, response);
  if (!attempt) { response.status(404).json({ error: 'Session not found' }); return; }
  attempt = await finalizeExpired(attempt);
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
