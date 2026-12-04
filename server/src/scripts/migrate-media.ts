import {readdir,stat,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {settings} from '../core/config.js';
import {mediaFileName,mediaInfo,storeMedia,validateStorage} from '../api/media-storage.js';
if(settings.mediaStorage!=='r2')throw new Error('Set MEDIA_STORAGE=r2 to copy legacy local files');
validateStorage();
const entries=await readdir(settings.uploadDirectory,{withFileTypes:true});
let copied=0,skipped=0;
for(const entry of entries){
 if(!entry.isFile()||!mediaFileName('/media/'+entry.name))continue;
 const path=join(settings.uploadDirectory,entry.name),size=(await stat(path)).size;
 const owner=await readFile(path+'.owner','utf8').then(value=>value.trim()).catch(error=>{if(error.code==='ENOENT')return null;throw error;});
 const existing=await mediaInfo(entry.name);
 if(existing){if(existing.size!==size)throw new Error('Existing R2 object size differs: '+entry.name);skipped++;continue;}
 // Historical files did not record owners. Authorization falls back to saved exam/session references.
 await storeMedia(path,entry.name,size,owner);copied++;
}
console.log('Copied '+copied+' local media objects; skipped '+skipped+' existing objects. Local files were not removed.');
