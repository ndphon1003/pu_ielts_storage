import { timingSafeEqual, createHash } from 'node:crypto';
import { settings } from '../core/config.js';
import { issueToken } from '../core/jwt.js';
import { hashPassword, verifyPassword } from '../core/password.js';

export function teacherIdentity() {
  return { _id: 'teacher', username: settings.teacherUsername, fullName: settings.teacherName, role: 'TEACHER' as const };
}
let cachedPassword = '';
let cachedHash: Promise<string> | undefined;
export async function login(username: string, password: string) {
  if (!settings.teacherUsername.trim() || !settings.teacherPassword) throw new Error('Teacher credentials are not configured');
  if (!cachedHash || cachedPassword !== settings.teacherPassword) {
    cachedPassword = settings.teacherPassword;
    cachedHash = hashPassword(settings.teacherPassword);
  }
  const validPassword = await verifyPassword(password, await cachedHash);
  const digest = (value: string) => createHash('sha256').update(value).digest();
  const validName = timingSafeEqual(digest(username), digest(settings.teacherUsername));
  if (!validName || !validPassword) return null;
  return { accessToken: issueToken(), tokenType: 'Bearer', user: teacherIdentity() };
}