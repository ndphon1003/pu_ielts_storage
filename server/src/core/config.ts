import { resolve } from 'node:path';
import dotenv from 'dotenv';

// Next loads root environment files. The old local file is a compatibility fallback.
dotenv.config({ path: resolve(process.cwd(), '.env'), quiet: true });
dotenv.config({ path: resolve(process.cwd(), 'backend/.env'), quiet: true });
const apiV1Prefix = '/api/v1';
if (process.env.API_V1_PREFIX && process.env.API_V1_PREFIX.replace(/\/+$/, '') !== apiV1Prefix)
  throw new Error('API_V1_PREFIX must be /api/v1');
export const settings = {
  appName: process.env.APP_NAME ?? 'PU IELTS Storage API',
  appEnv: process.env.APP_ENV ?? process.env.NODE_ENV ?? 'development',
  apiV1Prefix,
  mongodbUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017',
  mongodbDbName: process.env.MONGODB_DB_NAME ?? 'pu_ielts_storage',
  jwtSecret: process.env.JWT_SECRET ?? '',
  teacherUsername: process.env.TEACHER_USERNAME ?? 'phuonguyenhcmue',
  teacherName: process.env.TEACHER_NAME ?? 'Teacher',
  teacherPassword: process.env.TEACHER_PASSWORD_BASE64
    ? Buffer.from(process.env.TEACHER_PASSWORD_BASE64, 'base64').toString('utf8')
    : process.env.TEACHER_PASSWORD ?? '',
  // Retain the previous upload location so local media remains accessible.
  mediaStorage: process.env.MEDIA_STORAGE ?? 'local',
  r2AccountId: process.env.R2_ACCOUNT_ID ?? '',
  r2Bucket: process.env.R2_BUCKET ?? '',
  r2AccessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
  r2SecretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
  uploadDirectory: resolve(process.cwd(), process.env.UPLOAD_DIRECTORY ?? 'backend/uploads'),
};
