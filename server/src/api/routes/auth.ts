import { Router } from '../native-router.js';
import { requireAuth, requireTeacher } from '../middleware/auth.js';
import { login, teacherIdentity } from '../../services/auth.service.js';

export const authRouter = Router();
authRouter.use('/auth', (_request, response, next) => { response.setHeader('Cache-Control', 'no-store'); next(); });
authRouter.post('/auth/login', async (request, response) => {
  const body = request.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => !['login', 'password'].includes(key)) || typeof body.login !== 'string' || !body.login.trim() || body.login.length > 254 || typeof body.password !== 'string' || !body.password || body.password.length > 1024) {
    response.status(400).json({ error: 'Username and password are required' }); return;
  }
  const result = await login(body.login.trim(), body.password);
  if (!result) { response.status(401).json({ error: 'Invalid credentials' }); return; }
  response.json(result);
});
authRouter.get('/auth/me', requireAuth, requireTeacher, (_request, response) => {
  response.json({ user: teacherIdentity() });
});
