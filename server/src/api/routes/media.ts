import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { storeMedia, managedMedia } from '../media-storage.js';
import { canAccessMedia, issueMediaTicket } from '../media-access.js';
import { join } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Router } from '../native-router.js';
import { Readable } from 'node:stream';
import { settings } from '../../core/config.js';
import { requireAuth } from '../middleware/auth.js';

export const mediaRouter = Router();
const supported: Record<string, string> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp',
  'audio/mpeg': 'mp3', 'audio/mp3': 'mp3',
  'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/vnd.wave': 'wav',
  'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg',
  'video/mp4': 'mp4', 'video/webm': 'video.webm', 'video/quicktime': 'mov', 'video/ogg': 'ogv',
};
const standardLimit = 25 * 1024 * 1024;
const videoLimit = 500 * 1024 * 1024;

mediaRouter.post('/media', requireAuth, async (request, response) => {
  if (response.locals.user.role === 'RESULT') { response.status(403).json({ error: 'Result links are read-only' }); return; }
  const mimeType = request.header('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';
  const extension = supported[mimeType];
  if (!extension) { response.status(415).json({ error: 'Unsupported image, audio, or video type' }); return; }
  if (response.locals.user.role === 'GUEST' && (!mimeType.startsWith('audio/') || response.locals.attempt?.status !== 'IN_PROGRESS')) { response.status(403).json({ error: 'Active learner sessions can upload audio recordings only' }); return; }
  if (!request.raw.body) { response.status(400).json({ error: 'File is empty' }); return; }
  const staging = settings.mediaStorage === 'r2' ? tmpdir() : settings.uploadDirectory;
  await mkdir(staging, { recursive: true });
  const fileName = `${randomUUID()}.${extension}`;
  const temporaryPath = join(staging, `.${fileName}.upload`);
  const limit = mimeType.startsWith('video/') ? videoLimit : standardLimit;
  const declaredSize = Number(request.header('content-length'));
  if (Number.isFinite(declaredSize) && declaredSize > limit) {
    response.status(413).json({ error: `File exceeds the ${limit / 1024 / 1024} MB upload limit` });
    return;
  }
  let size = 0;
  let header = Buffer.alloc(0);
  const meter = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      size += chunk.length;
      if (header.length < 32) header = Buffer.concat([header, chunk.subarray(0, 32 - header.length)]);
      callback(size > limit ? new UploadTooLargeError() : null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(request.raw.body as import('node:stream/web').ReadableStream), meter, createWriteStream(temporaryPath, { flags: 'wx' }));
    if (!size) { await unlink(temporaryPath).catch(() => undefined); response.status(400).json({ error: 'File is empty' }); return; }
    if (!matchesSignature(header, mimeType)) { await unlink(temporaryPath).catch(() => undefined); response.status(400).json({ error: 'File content does not match its media type' }); return; }
    await storeMedia(temporaryPath, fileName, size, response.locals.user.role === 'GUEST' ? response.locals.user._id : 'teacher');
    await unlink(temporaryPath).catch(() => undefined);
  } catch (error) {
    await unlink(temporaryPath).catch(() => undefined);
    if (error instanceof UploadTooLargeError) { response.status(413).json({ error: `File exceeds the ${limit / 1024 / 1024} MB upload limit` }); return; }
    throw error;
  }
  response.status(201).json({
    url: `${settings.apiV1Prefix}/media/${fileName}`,
    mimeType,
    size,
  });
});

mediaRouter.post('/media/access', requireAuth, async (request, response) => {
 const file = managedMedia(request.body?.url);
 if (!file || Object.keys(request.body ?? {}).some(key => key !== 'url')) { response.status(400).json({ error: 'Invalid media reference' }); return; }
 if (!await canAccessMedia(file.name, response.locals.user, response.locals.attempt)) { response.status(404).json({ error: 'Media not found' }); return; }
 const bearer = request.header('authorization')!.slice('Bearer '.length);
 const ticket = issueMediaTicket(file.name, response.locals.user, bearer);
 response.json({ url: settings.apiV1Prefix + '/media/' + file.name + '?ticket=' + ticket });
});

class UploadTooLargeError extends Error {}

function matchesSignature(file: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/png') return file.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === 'image/jpeg') return file[0] === 0xff && file[1] === 0xd8 && file[2] === 0xff;
  if (mimeType === 'image/webp') return file.subarray(0, 4).toString() === 'RIFF' && file.subarray(8, 12).toString() === 'WEBP';
  if (['audio/wav', 'audio/x-wav', 'audio/vnd.wave'].includes(mimeType)) return file.subarray(0, 4).toString() === 'RIFF' && file.subarray(8, 12).toString() === 'WAVE';
  if (['audio/mpeg', 'audio/mp3'].includes(mimeType)) return file.subarray(0, 3).toString() === 'ID3' || (file[0] === 0xff && (file[1] & 0xe0) === 0xe0);
  if (['audio/mp4', 'audio/x-m4a'].includes(mimeType)) return file.subarray(4, 8).toString() === 'ftyp';
  if (mimeType === 'audio/webm') return file.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  if (mimeType === 'audio/ogg') return file.subarray(0, 4).toString() === 'OggS';
  if (['video/mp4', 'video/quicktime'].includes(mimeType)) return file.subarray(4, 8).toString() === 'ftyp';
  if (mimeType === 'video/webm') return file.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  if (mimeType === 'video/ogg') return file.subarray(0, 4).toString() === 'OggS';
  return false;
}
