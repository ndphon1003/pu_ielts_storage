import cors from 'cors';
import express from 'express';
import { healthRouter } from './api/routes/health.js';
import { authRouter } from './api/routes/auth.js';
import { examRouter } from './api/routes/exams.js';
import { mediaRouter } from './api/routes/media.js';
import { attemptRouter } from './api/routes/attempts.js';
import { invitationRouter } from './api/routes/invitations.js';
import { settings } from './core/config.js';

export const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: settings.corsOrigins, credentials: true }));
app.use(express.json({ limit: '2mb' }));

app.get('/', (_request, response) => {
  response.json({
    message: `${settings.appName} is running`,
    environment: settings.appEnv,
  });
});

app.use(settings.apiV1Prefix, healthRouter);
app.use(settings.apiV1Prefix, authRouter);
app.use(settings.apiV1Prefix, examRouter);
app.use(settings.apiV1Prefix, mediaRouter);
app.use(settings.apiV1Prefix, attemptRouter);
app.use(settings.apiV1Prefix, invitationRouter);
app.use(`${settings.apiV1Prefix}/media`, express.static(settings.uploadDirectory, {
  fallthrough: false,
  immutable: true,
  maxAge: '1y',
  index: false,
  dotfiles: 'deny',
  setHeaders(response) { response.setHeader('X-Content-Type-Options', 'nosniff'); },
}));
app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  if (response.headersSent) return;
  if (error instanceof SyntaxError && 'status' in error && error.status === 400) { response.status(400).json({ error: 'Invalid JSON' }); return; }
  if (typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.too.large') { response.status(413).json({ error: 'Upload is too large' }); return; }
  if (typeof error === 'object' && error !== null && 'status' in error && error.status === 404) { response.status(404).json({ error: 'File not found' }); return; }
  console.error('API error:', error);
  response.status(500).json({ error: 'Internal server error' });
});
