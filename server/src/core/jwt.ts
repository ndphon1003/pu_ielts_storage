import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { settings } from './config.js';

const issuer = 'pu-ielts-storage';
const lifetimeSeconds = 8 * 60 * 60;
function secret() {
  if (Buffer.byteLength(settings.jwtSecret) < 32) throw new Error('JWT_SECRET must contain at least 32 bytes');
  return settings.jwtSecret;
}
function sign(value: string) { return createHmac('sha256', secret()).update(value).digest('base64url'); }
export function teacherSubject() {
  // Changing configured credentials invalidates existing teacher sessions.
  return 'teacher:' + sign(settings.teacherUsername + '\0' + settings.teacherPassword);
}
export function issueToken(): string {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: teacherSubject(), role: 'TEACHER', iss: issuer, aud: 'teacher-console', iat: now, exp: now + lifetimeSeconds })).toString('base64url');
  return header + '.' + payload + '.' + sign(header + '.' + payload);
}
export function verifyToken(token: string): boolean {
  if (token.length > 4096 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return false;
  try {
    const [headerPart, payloadPart, signature] = token.split('.');
    const expected = Buffer.from(sign(headerPart + '.' + payloadPart));
    const actual = Buffer.from(signature!);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
    const header = JSON.parse(Buffer.from(headerPart!, 'base64url').toString());
    const payload = JSON.parse(Buffer.from(payloadPart!, 'base64url').toString());
    const now = Math.floor(Date.now() / 1000);
    return header.alg === 'HS256' && header.typ === 'JWT' && payload.iss === issuer && payload.aud === 'teacher-console' && payload.role === 'TEACHER' && payload.sub === teacherSubject() && Number.isInteger(payload.iat) && payload.iat <= now && Number.isInteger(payload.exp) && payload.exp > now && payload.exp - payload.iat === lifetimeSeconds;
  } catch { return false; }
}
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export const guestAccessToken = (attemptId: string, clientKey: string) => 'guest.' + sign('session:' + attemptId + ':' + clientKey);
// Separate capability: only the published result, never an invitation or a guest claim.
export function sessionResultToken(attemptId: string) {
  return 'result.' + attemptId + '.' + sign('result-link:v1:' + attemptId);
}
export function verifySessionResultToken(token: string): string | null {
  const match = /^result\.([a-f0-9]{24})\.[A-Za-z0-9_-]{43}$/.exec(token);
  if (!match) return null;
  const id = match[1]!;
  const expected = Buffer.from(sessionResultToken(id));
  const actual = Buffer.from(token);
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? id : null;
}
// Reproducible, domain-separated invitation alias. It is not a learner credential.
export function sessionInvitationToken(attemptId: string) {
  return attemptId + '.' + sign('invitation-link:v1:' + attemptId);
}
export function verifySessionInvitationToken(token: string): string | null {
  const match = /^([a-f0-9]{24})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match) return null;
  const id = match[1]!;
  const expected = Buffer.from(sessionInvitationToken(id));
  const actual = Buffer.from(token);
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? id : null;
}
