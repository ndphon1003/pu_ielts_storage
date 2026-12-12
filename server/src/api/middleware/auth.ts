import type { RequestHandler } from '../native-router.js';
import { hashToken, verifyToken, verifySessionResultToken } from '../../core/jwt.js';
import { AttemptModel } from '../../models/attempt.model.js';
import { teacherIdentity } from '../../services/auth.service.js';

export const requireAuth: RequestHandler = async (request, response, next) => {
  const token = /^Bearer ([A-Za-z0-9_.-]+)$/.exec(request.header('authorization') ?? '')?.[1];
  if (token?.startsWith('result.')) {
    const id = verifySessionResultToken(token);
    const attempt = id && await AttemptModel.findOne({ _id: id, revokedAt: null, status: 'GRADED', 'grading.releasedAt': { $ne: null } });
    if (attempt) {
      response.locals.user = { _id: attempt.id, role: 'RESULT' };
      response.locals.attempt = attempt;
      next(); return;
    }
  } else if (token?.startsWith('guest.') && /^guest\.[A-Za-z0-9_-]{43}$/.test(token)) {
    const attempt = await AttemptModel.findOne({ accessTokenHash: hashToken(token), revokedAt: null, status: { $ne: 'INVITED' } });
    if (attempt) {
      response.locals.user = { _id: attempt.id, role: 'GUEST' };
      response.locals.attempt = attempt;
      next(); return;
    }
  } else if (token && verifyToken(token)) {
    response.locals.user = teacherIdentity();
    next(); return;
  }
  response.status(401).json({ error: 'Authentication required or session access expired' });
};
export const requireTeacher: RequestHandler = (_request, response, next) => {
  if (response.locals.user?.role !== 'TEACHER') { response.status(403).json({ error: 'Teacher access required' }); return; }
  next();
};