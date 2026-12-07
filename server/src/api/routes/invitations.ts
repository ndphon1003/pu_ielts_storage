import { randomBytes } from 'node:crypto';
import { Router } from '../native-router.js';
import { isValidObjectId } from 'mongoose';
import { requireAuth, requireTeacher } from '../middleware/auth.js';
import { ExamModel } from '../../models/exam.model.js';
import { AttemptModel } from '../../models/attempt.model.js';
import { guestAccessToken, hashToken } from '../../core/jwt.js';
import { serializeAttempt } from '../../services/attempt.service.js';

export const invitationRouter = Router();
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
invitationRouter.use(['/invitations', '/exams/:id/invitations'], (_request, response, next) => { response.setHeader('Cache-Control', 'no-store'); next(); });

invitationRouter.post('/exams/:id/invitations', requireAuth, requireTeacher, async (request, response) => {
  if (!isValidObjectId(request.params.id)) { response.status(400).json({ error: 'Invalid exam ID' }); return; }
  const exam = await ExamModel.findOne({ _id: request.params.id, status: 'PUBLISHED' });
  if (!exam) { response.status(409).json({ error: 'Publish this exam before exporting a link' }); return; }
  const token = randomBytes(32).toString('base64url');
  try {
    const attempt = await AttemptModel.create({ examId: exam._id, status: 'INVITED', invitationTokenHash: hashToken(token) });
    // Cover an invitation created concurrently with a cascading exam deletion.
    if (!await ExamModel.exists({ _id: exam._id })) {
      await AttemptModel.deleteOne({ _id: attempt._id });
      response.status(404).json({ error: 'Exam not found' }); return;
    }
    response.status(201).json({ token, attempt: serializeAttempt(attempt, 'TEACHER') });
  } catch (error) {
    if (!await ExamModel.exists({ _id: exam._id })) { response.status(404).json({ error: 'Exam not found' }); return; }
    throw error;
  }
});
invitationRouter.get('/invitations/:token', async (request, response) => {
  const token = String(request.params.token);
  if (!tokenPattern.test(token)) { response.status(404).json({ error: 'Invitation not found' }); return; }
  const attempt = await AttemptModel.findOne({ invitationTokenHash: hashToken(token) });
  if (!attempt || attempt.revokedAt) { response.status(404).json({ error: 'This invitation is unavailable' }); return; }
  const exam = await ExamModel.findById(attempt.examId);
  if (!exam || (attempt.status === 'INVITED' && exam.status !== 'PUBLISHED')) { response.status(404).json({ error: 'This exam is currently unavailable' }); return; }
  response.json({
    invitation: { id: attempt.id, claimed: attempt.status !== 'INVITED' },
    exam: { title: exam.title, description: exam.description, durationMinutes: exam.durationMinutes, skills: ['listening', 'reading', 'writing', 'speaking'].filter(skill => exam.get(skill) != null) },
  });
});
invitationRouter.post('/invitations/:token/start', async (request, response) => {
  const token = String(request.params.token);
  const body = request.body;
  if (!tokenPattern.test(token) || !body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => !['learner', 'clientKey'].includes(key)) || typeof body.clientKey !== 'string' || !tokenPattern.test(body.clientKey)) {
    response.status(400).json({ error: 'Valid invitation and session key are required' }); return;
  }
  const learner = body.learner;
  if (!learner || typeof learner !== 'object' || Array.isArray(learner) || Object.keys(learner).some(key => !['fullName', 'email', 'phone', 'className'].includes(key)) ||
    typeof learner.fullName !== 'string' || learner.fullName.trim().length < 2 || learner.fullName.length > 120 ||
    typeof learner.email !== 'string' || learner.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(learner.email.trim()) ||
    (learner.phone !== undefined && (typeof learner.phone !== 'string' || learner.phone.length > 40)) ||
    (learner.className !== undefined && (typeof learner.className !== 'string' || learner.className.length > 120))) {
    response.status(400).json({ error: 'Enter your full name and a valid email address' }); return;
  }
  const existing = await AttemptModel.findOne({ invitationTokenHash: hashToken(token), revokedAt: null }).select('+claimKeyHash');
  if (!existing) { response.status(404).json({ error: 'This invitation is unavailable' }); return; }
  const accessToken = guestAccessToken(existing.id, body.clientKey);
  let attempt = existing;
  let created = false;
  if (existing.status === 'INVITED') {
    const exam = await ExamModel.findOne({ _id: existing.examId, status: 'PUBLISHED' });
    if (!exam) { response.status(409).json({ error: 'This exam is currently unavailable' }); return; }
    const now = new Date();
    const deadlineAt = exam.durationMinutes ? new Date(now.getTime() + exam.durationMinutes * 60000) : null;
    const claimed = await AttemptModel.findOneAndUpdate({ _id: existing._id, status: 'INVITED', revokedAt: null }, { $set: {
      learner: { fullName: learner.fullName.trim(), email: learner.email.trim().toLowerCase(), phone: learner.phone?.trim() ?? '', className: learner.className?.trim() ?? '' },
      startedAt: now, deadlineAt, lastSavedAt: now, status: 'IN_PROGRESS', claimKeyHash: hashToken(body.clientKey), accessTokenHash: hashToken(accessToken),
    }, $inc: { __v: 1 } }, { returnDocument: 'after', runValidators: true });
    if (claimed) { attempt = claimed; created = true; }
    else {
      const retried = await AttemptModel.findOne({ _id: existing._id, claimKeyHash: hashToken(body.clientKey), revokedAt: null });
      if (!retried) { response.status(409).json({ error: 'This link has already been used for another session' }); return; }
      attempt = retried;
    }
  } else if (existing.claimKeyHash !== hashToken(body.clientKey)) {
    response.status(409).json({ error: 'This link has already been used. Resume in the browser where you started.' }); return;
  }
  response.status(created ? 201 : 200).json({ accessToken, attempt: serializeAttempt(attempt, 'GUEST') });
});
