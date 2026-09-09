import cors from 'cors';
import express from 'express';
import { healthRouter } from './api/routes/health.js';
import { settings } from './core/config.js';

export const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: settings.corsOrigins, credentials: true }));
app.use(express.json());

app.get('/', (_request, response) => {
  response.json({
    message: `${settings.appName} is running`,
    environment: settings.appEnv,
  });
});

app.use(settings.apiV1Prefix, healthRouter);
