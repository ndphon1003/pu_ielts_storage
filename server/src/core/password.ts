import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(32);
  const hash = await scrypt(password, salt, 64) as Buffer;
  return `scrypt:${salt.toString('hex')}:${hash.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt' || !/^[a-f0-9]{64}$/.test(parts[1]!) || !/^[a-f0-9]{128}$/.test(parts[2]!)) return false;
  const actual = await scrypt(password, Buffer.from(parts[1]!, 'hex'), 64) as Buffer;
  return timingSafeEqual(actual, Buffer.from(parts[2]!, 'hex'));
}
