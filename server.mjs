import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express from 'express';
import { isApiPath, isNextPath, isLegacyPage } from './server/routing.mjs';

const dev = process.argv.includes('--dev');
process.env.NODE_ENV ??= dev ? 'development' : 'production';
const root = fileURLToPath(new URL('.', import.meta.url));
const browser = join(root, 'frontend/dist/frontend/browser');
const shell = join(browser, 'index.csr.html');
if (!existsSync(shell)) {
  throw new Error('Missing Angular CSR shell. Run npm run build:legacy first.');
}

const { settings } = await import('./backend/dist/core/config.js');
const { connectDatabase, disconnectDatabase } = await import('./backend/dist/core/database.js');
const { initializeDatabase } = await import('./backend/dist/core/initialize-database.js');
const { app: api } = await import('./backend/dist/app.js');
const { default: next } = await import('next');

if (settings.apiV1Prefix !== '/api/v1') throw new Error('The unified application requires API_V1_PREFIX=/api/v1');
if (Buffer.byteLength(settings.jwtSecret) < 32) throw new Error('JWT_SECRET must contain at least 32 bytes');
if (!settings.teacherUsername.trim() || !settings.teacherPassword) throw new Error('Configure teacher credentials');

const app = next({ dev, dir: root, hostname: settings.host, port: settings.port });
await app.prepare();
const handleNext = app.getRequestHandler();
const legacy = express();
legacy.disable('x-powered-by');
legacy.use(express.static(browser, { index: false, redirect: false, dotfiles: 'deny' }));
legacy.use((req, res, nextMiddleware) => {
  if ((req.method === 'GET' || req.method === 'HEAD') && isLegacyPage(req.path)) {
    res.setHeader('Cache-Control', 'no-store');
    return res.sendFile(shell, { cacheControl: false });
  }
  nextMiddleware();
});
legacy.use((req, res, nextMiddleware) => {
  Promise.resolve(handleNext(req, res)).catch(nextMiddleware);
});

const server = createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0];
  // Pass the original Node request/response to preserve streaming, Range and auth.
  if (isApiPath(path, settings.apiV1Prefix)) return api(req, res);
  if (!isNextPath(path) && (req.method === 'GET' || req.method === 'HEAD')) return legacy(req, res);
  Promise.resolve(handleNext(req, res)).catch((error) => {
    console.error('Next.js request failed:', error);
    if (res.headersSent) res.destroy();
    else { res.statusCode = 500; res.end('Internal server error'); }
  });
});
server.requestTimeout = 30 * 60 * 1000;

try {
  await connectDatabase();
  await initializeDatabase();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(settings.port, settings.host, resolve);
  });
  console.log('PU IELTS Storage listening on http://' + settings.host + ':' + settings.port);
} catch (error) {
  await disconnectDatabase().catch(console.error);
  await app.close().catch(console.error);
  throw error;
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    const timeout = setTimeout(() => process.exit(1), 10000).unref();
    server.close(async (error) => {
      try {
        if (error) throw error;
        await disconnectDatabase();
        await app.close();
      } catch (cause) {
        console.error('Shutdown failed:', cause);
        process.exitCode = 1;
      } finally {
        clearTimeout(timeout);
      }
    });
  });
}
