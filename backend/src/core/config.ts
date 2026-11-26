import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import dotenv from 'dotenv';

// Resolve from this module so both src/ and dist/ load backend/.env.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const port = Number(process.env.PORT ?? '8000');
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

const apiV1Prefix = (process.env.API_V1_PREFIX ?? '/api/v1').replace(/\/+$/, '');
if (!/^\/[a-zA-Z0-9_/-]+$/.test(apiV1Prefix)) {
  throw new Error('API_V1_PREFIX must be a non-root path such as /api/v1');
}

export const settings = {
  appName: process.env.APP_NAME ?? 'PU IELTS Storage API',
  appEnv: process.env.APP_ENV ?? process.env.NODE_ENV ?? 'development',
  host: process.env.HOST ?? '127.0.0.1',
  port,
  apiV1Prefix,
  mongodbUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017',
  mongodbDbName: process.env.MONGODB_DB_NAME ?? 'pu_ielts_storage',
  jwtSecret: process.env.JWT_SECRET ?? '',
  teacherUsername: process.env.TEACHER_USERNAME ?? 'phuonguyenhcmue',
  teacherName: process.env.TEACHER_NAME ?? 'Teacher',
  teacherPassword: process.env.TEACHER_PASSWORD_BASE64
    ? Buffer.from(process.env.TEACHER_PASSWORD_BASE64, 'base64').toString('utf8')
    : process.env.TEACHER_PASSWORD ?? '',
  uploadDirectory: resolve(
    fileURLToPath(new URL('../..', import.meta.url)),
    process.env.UPLOAD_DIRECTORY ?? 'uploads',
  ),
  corsOrigins: (process.env.BACKEND_CORS_ORIGINS ?? 'http://localhost:4200,http://127.0.0.1:4200')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
