export async function uploadMedia(file,token){
 if(!token)throw new Error('Authentication required');
 const limit=file.type.startsWith('video/')?500:25;
 if(file.size>limit*1024*1024)throw new Error('Please choose a file no larger than '+limit+' MB.');
 const response=await fetch('/api/v1/media',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':file.type},body:file,cache:'no-store'});
 const data=await response.json().catch(()=>null);
 if(!response.ok||typeof data?.url!=='string')throw new Error(data?.error??'Unable to upload this file.');
 return data.url;
}
import {request} from './client-api.mjs';
export async function resolveMedia(key,token){
 if(!key?.startsWith('media:')){
  if(!key)return '';
  let url;try{url=new URL(key,window.location.origin);}catch{return '';}
  if(/^\/api\/v1\/media\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.[a-z.0-9]+$/.test(url.pathname)){
   if(!token)return '';
   const response=await request('/media/access',{token,method:'POST',body:{url:url.pathname}});
   return response.url;
  }
  return key;
 }
 return new Promise(resolve=>{
 try{
  const req=indexedDB.open('ielts-practice-media',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('files');
  req.onerror=()=>resolve('');
  req.onsuccess=()=>{const db=req.result;const get=db.transaction('files').objectStore('files').get(key);get.onsuccess=()=>{db.close();resolve(get.result?URL.createObjectURL(get.result):'');};get.onerror=()=>{db.close();resolve('');};};
 }catch{resolve('');}
 });
}
