import { mediaFileName,mediaInfo,openMedia } from './media-storage.js';
import { verifyMediaTicket } from './media-access.js';
import { jsonError } from './native-router.js';
export { mediaFileName } from './media-storage.js';
export function parseRange(value:string,size:number):[number,number]|null{
 const match=/^bytes=(\d*)-(\d*)$/.exec(value);
 if(!match||(!match[1]&&!match[2])||size<=0)return null;
 let start:number,end:number;
 if(!match[1]){const suffix=Number(match[2]);if(!Number.isSafeInteger(suffix)||suffix<=0)return null;start=Math.max(0,size-suffix);end=size-1;}
 else{start=Number(match[1]);end=match[2]?Math.min(Number(match[2]),size-1):size-1;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||end<start)return null;}
 return [start,end];
}
export async function readMedia(raw:Request,path:string):Promise<Response>{
 const file=mediaFileName(path);
 if(!file)return jsonError(404,'File not found');
 if(!await verifyMediaTicket(file.name,new URL(raw.url).searchParams.get('ticket')))return jsonError(401,'Media access expired or unavailable');
 const info=await mediaInfo(file.name);
 if(!info)return jsonError(404,'File not found');
 const size=info.size;
 const headers=new Headers({'Content-Type':file.type,'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'});
 const range=raw.headers.get('range');let bounds:[number,number]|undefined;
 if(range){const parsed=parseRange(range,size);if(!parsed){headers.set('Content-Range','bytes */'+size);return new Response(null,{status:416,headers});}bounds=parsed;headers.set('Content-Range','bytes '+bounds[0]+'-'+bounds[1]+'/'+size);}
 headers.set('Content-Length',String(bounds?bounds[1]-bounds[0]+1:size));
 return new Response(raw.method==='HEAD'?null:await openMedia(file.name,bounds),{status:bounds?206:200,headers});
}
