import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { settings } from '../core/config.js';
import { jsonError } from './native-router.js';

const types: Record<string,string> = {
  png:'image/png', jpg:'image/jpeg', webp:'image/webp', mp3:'audio/mpeg',
  wav:'audio/wav', m4a:'audio/mp4', webm:'audio/webm', ogg:'audio/ogg',
  mp4:'video/mp4', 'video.webm':'video/webm', mov:'video/quicktime', ogv:'video/ogg',
};
export function mediaFileName(path: string) {
  const match = /^\/media\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.([a-z.0-9]+))$/i.exec(path);
  if (!match || !types[match[2]!]) return null;
  return { name: match[1]!, type: types[match[2]!]! };
}
export function parseRange(value: string, size: number): [number,number] | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2]) || size <= 0) return null;
  let start: number, end: number;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix); end = size - 1;
  } else {
    start = Number(match[1]); end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) return null;
  }
  return [start,end];
}
export async function readMedia(raw: Request, path: string): Promise<Response> {
  const file = mediaFileName(path);
  if (!file) return jsonError(404,'File not found');
  const location = join(settings.uploadDirectory,file.name);
  let size: number;
  try {
    const info = await stat(location);
    if (!info.isFile()) return jsonError(404,'File not found');
    size = info.size;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return jsonError(404,'File not found');
    throw error;
  }
  const headers = new Headers({ 'Content-Type':file.type, 'Accept-Ranges':'bytes', 'X-Content-Type-Options':'nosniff', 'Cache-Control':'private, no-store' });
  const range = raw.headers.get('range');
  let bounds: [number,number] | undefined;
  if (range) {
    const parsed = parseRange(range,size);
    if (!parsed) { headers.set('Content-Range','bytes */'+size); return new Response(null,{status:416,headers}); }
    bounds=parsed; headers.set('Content-Range','bytes '+bounds[0]+'-'+bounds[1]+'/'+size);
  }
  headers.set('Content-Length',String(bounds?bounds[1]-bounds[0]+1:size));
  const body=raw.method==='HEAD'?null:Readable.toWeb(createReadStream(location,bounds?{start:bounds[0],end:bounds[1]}:undefined)) as ReadableStream;
  return new Response(body,{status:bounds?206:200,headers});
}
