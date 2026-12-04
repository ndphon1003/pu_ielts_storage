/**
 * Small framework-independent HTTP contract for the existing domain handlers.
 * Production receives the actual Web Request from a Next.js Route Handler.
 */
export class Request {
  params: Record<string, string> = {};
  body: any = undefined;
  constructor(public readonly raw: globalThis.Request) {}
  header(name: string) { return this.raw.headers.get(name) ?? undefined; }
}
export class Response {
  locals: Record<string, any> = {};
  headers = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  result?: globalThis.Response;
  private code = 200;
  status(code: number) { this.code = code; return this; }
  setHeader(name: string, value: string) { this.headers.set(name, value); }
  json(value: unknown) {
    this.headers.set('Content-Type', 'application/json; charset=utf-8');
    this.result = new globalThis.Response(JSON.stringify(value), { status: this.code, headers: this.headers });
  }
  send() { this.result = new globalThis.Response(null, { status: this.code, headers: this.headers }); }
}
export type RequestHandler = (request: Request, response: Response, next: () => void) => void | Promise<void>;
type Route = { method: string; pattern: string; handlers: RequestHandler[] };
function segments(path: string) { return path.replace(/\/$/, '').split('/').slice(1); }
function match(pattern: string, path: string, prefix = false): Record<string, string> | null {
  const expected = segments(pattern), actual = segments(path);
  if (prefix ? expected.length > actual.length : expected.length !== actual.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < expected.length; i++) {
    const key = expected[i]!, value = actual[i]!;
    if (key.startsWith(':')) {
      if (!value) return null;
      try { params[key.slice(1)] = decodeURIComponent(value); } catch { return null; }
    } else if (key !== value) return null;
  }
  return params;
}
class NativeRouter {
  routes: Route[] = [];
  middleware: { patterns: string[]; handler: RequestHandler }[] = [];
  use(patterns: string | string[], handler: RequestHandler) { this.middleware.push({ patterns: Array.isArray(patterns) ? patterns : [patterns], handler }); }
  private route(method: string, pattern: string, handlers: RequestHandler[]) { this.routes.push({ method, pattern, handlers }); }
  get(pattern: string, ...handlers: RequestHandler[]) { this.route('GET', pattern, handlers); }
  post(pattern: string, ...handlers: RequestHandler[]) { this.route('POST', pattern, handlers); }
  put(pattern: string, ...handlers: RequestHandler[]) { this.route('PUT', pattern, handlers); }
  delete(pattern: string, ...handlers: RequestHandler[]) { this.route('DELETE', pattern, handlers); }
}
export const Router = () => new NativeRouter();
export function jsonError(code: number, error: string) {
  const response = new Response(); response.status(code).json({ error }); return response.result!;
}
export async function readJson(request: Request, limit = 2 * 1024 * 1024) {
  const type = request.header('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (type !== 'application/json' || !request.raw.body) return;
  const length = Number(request.header('content-length'));
  if (Number.isFinite(length) && length > limit) throw new HttpError(413, 'Request body is too large');
  const reader = request.raw.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel().catch(() => undefined); throw new HttpError(413, 'Request body is too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  try { request.body = size ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}; }
  catch { throw new HttpError(400, 'Invalid JSON'); }
}
export class HttpError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}
export async function dispatch(routers: NativeRouter[], raw: globalThis.Request, path: string) {
  const request = new Request(raw);
  const response = new Response();
  try {
    const method = raw.method === 'HEAD' ? 'GET' : raw.method;
    for (const router of routers) {
      const route = router.routes.find(route => route.method === method && match(route.pattern, path) !== null);
      if (!route) continue;
      request.params = match(route.pattern, path)!;
      await readJson(request);
      const handlers = routers.flatMap(r => r.middleware.filter(m => m.patterns.some(p => match(p, path, true) !== null)).map(m => m.handler)).concat(route.handlers);
      for (const handler of handlers) {
        let next = false;
        await handler(request, response, () => { next = true; });
        if (response.result) {
          if (raw.method === 'HEAD') return new globalThis.Response(null, { status: response.result.status, headers: response.result.headers });
          return response.result;
        }
        if (!next) throw new Error('API handler did not return a response');
      }
      throw new Error('API route did not return a response');
    }
    return jsonError(404, 'Not found');
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    console.error('API error:', error);
    return jsonError(500, 'Internal server error');
  }
}
