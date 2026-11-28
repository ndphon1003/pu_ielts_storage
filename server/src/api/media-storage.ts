import { createReadStream } from 'node:fs';
import { mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { S3Client, HeadObjectCommand, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { settings } from '../core/config.js';

export const mediaTypes: Record<string,string> = {
 png:'image/png',jpg:'image/jpeg',webp:'image/webp',mp3:'audio/mpeg',
 wav:'audio/wav',m4a:'audio/mp4',webm:'audio/webm',ogg:'audio/ogg',
 mp4:'video/mp4','video.webm':'video/webm',mov:'video/quicktime',ogv:'video/ogg',
};
export function mediaFileName(path:string) {
 const match=/^\/media\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.([a-z.0-9]+))$/.exec(path);
 if(!match||!mediaTypes[match[2]!])return null;
 return {name:match[1]!,type:mediaTypes[match[2]!]!};
}
export function managedMedia(value:unknown) {
 if(typeof value!=='string')return null;
 try {
  const url=new URL(value,'https://local.invalid');
  if(url.protocol!=='https:'&&url.protocol!=='http:')return null;
  return mediaFileName(url.pathname.startsWith('/api/v1/media/')?url.pathname.slice('/api/v1'.length):'');
 }catch{return null;}
}
function safeName(name:string) {
 const file=mediaFileName('/media/'+name);
 if(!file)throw new Error('Invalid media name');
 return file;
}
type Info={size:number;owner:string|null};
let client:S3Client|undefined;
export function validateStorage() {
 if(!['local','r2'].includes(settings.mediaStorage))throw new Error('MEDIA_STORAGE must be local or r2');
 if(settings.mediaStorage==='r2'&&(!/^[a-f0-9]{32}$/i.test(settings.r2AccountId)||!settings.r2Bucket||!settings.r2AccessKeyId||!settings.r2SecretAccessKey))throw new Error('Configure all R2 credentials');
}
function r2() {
 validateStorage();
 return client??=new S3Client({region:'auto',endpoint:'https://'+settings.r2AccountId+'.r2.cloudflarestorage.com',credentials:{accessKeyId:settings.r2AccessKeyId,secretAccessKey:settings.r2SecretAccessKey},requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED'});
}
const key=(name:string)=>'media/'+safeName(name).name;
function notFound(error:unknown){
 return typeof error==='object'&&error!==null&&('code' in error&&error.code==='ENOENT'||'name' in error&&['NotFound','NoSuchKey'].includes(String(error.name))||'$metadata' in error&&(error.$metadata as {httpStatusCode?:number})?.httpStatusCode===404);
}
export async function mediaInfo(name:string):Promise<Info|null>{
 safeName(name);
 if(settings.mediaStorage==='r2'){
  try{const result=await r2().send(new HeadObjectCommand({Bucket:settings.r2Bucket,Key:key(name)}));return {size:result.ContentLength??0,owner:result.Metadata?.owner??null};}catch(error){if(notFound(error))return null;throw error;}
 }
 const file=join(settings.uploadDirectory,name);
 try{const info=await stat(file);if(!info.isFile())return null;
  let owner:string|null=null;try{owner=await readFile(file+'.owner','utf8');}catch(error){if(!notFound(error))throw error;}
  return {size:info.size,owner};
 }catch(error){if(notFound(error))return null;throw error;}
}
export async function storeMedia(temporaryPath:string,name:string,size:number,owner:string|null){
 const file=safeName(name);
 if(settings.mediaStorage==='r2'){
  await r2().send(new PutObjectCommand({Bucket:settings.r2Bucket,Key:key(name),Body:createReadStream(temporaryPath),ContentLength:size,ContentType:file.type,Metadata:owner?{owner}:undefined}));
  return;
 }
 await mkdir(settings.uploadDirectory,{recursive:true});
 const target=join(settings.uploadDirectory,name);
 if(owner)await writeFile(target+'.owner',owner,{flag:'wx'});
 try{await rename(temporaryPath,target);}catch(error){if(owner)await unlink(target+'.owner').catch(()=>undefined);throw error;}
}
export async function openMedia(name:string,bounds?:[number,number]):Promise<ReadableStream>{
 safeName(name);
 if(settings.mediaStorage==='r2'){
  const result=await r2().send(new GetObjectCommand({Bucket:settings.r2Bucket,Key:key(name),Range:bounds?'bytes='+bounds[0]+'-'+bounds[1]:undefined}));
  if(!result.Body)throw new Error('Media body missing');
  return result.Body.transformToWebStream() as ReadableStream;
 }
 return Readable.toWeb(createReadStream(join(settings.uploadDirectory,name),bounds?{start:bounds[0],end:bounds[1]}:undefined)) as ReadableStream;
}
