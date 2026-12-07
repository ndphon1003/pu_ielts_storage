import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { healthRouter } from './api/routes/health.js';
import { authRouter } from './api/routes/auth.js';
import { examRouter } from './api/routes/exams.js';
import { mediaRouter } from './api/routes/media.js';
import { attemptRouter } from './api/routes/attempts.js';
import { siteSettingsRouter } from './api/routes/site-settings.js';
import { invitationRouter } from './api/routes/invitations.js';
import { settings } from './core/config.js';
import { dispatch, jsonError } from './api/native-router.js';
import { readMedia } from './api/media-read.js';

const routers=[healthRouter,authRouter,examRouter,mediaRouter,attemptRouter,invitationRouter,siteSettingsRouter];
export async function handleApi(request: Request): Promise<Response> {
  const pathname = new URL(request.url).pathname;
  if (!pathname.startsWith(settings.apiV1Prefix+'/')) return jsonError(404,'Not found');
  const path = pathname.slice(settings.apiV1Prefix.length);
  try {
    if ((request.method==='GET'||request.method==='HEAD') && path.startsWith('/media/')) return await readMedia(request,path);
    return await dispatch(routers,request,path);
  } catch(error) {console.error('API error:',error);return jsonError(500,'Internal server error');}
}
/** Node HTTP adapter for the existing integration suite only; production uses Next.js. */
export const app = {
  listen(port: number, host: string) {
    return createServer(async (req,res)=>{
      try {
        const method=req.method??'GET';
        const headers=new Headers();
        for(const [key,value] of Object.entries(req.headers)) {
          if(Array.isArray(value))for(const item of value)headers.append(key,item);
          else if(value!==undefined)headers.set(key,value);
        }
        const init: RequestInit & {duplex?:'half'}={method,headers};
        if(method!=='GET'&&method!=='HEAD'){init.body=Readable.toWeb(req) as ReadableStream;init.duplex='half';}
        const request=new Request('http://'+(req.headers.host??'127.0.0.1')+(req.url??'/'),init);
        const response=await handleApi(request);
        res.writeHead(response.status,Object.fromEntries(response.headers));
        if(response.body)await pipeline(Readable.fromWeb(response.body as import('node:stream/web').ReadableStream),res);
        else res.end();
      }catch(error){console.error(error);if(!res.headersSent)res.writeHead(500);res.end();}
    }).listen(port,host);
  },
};
