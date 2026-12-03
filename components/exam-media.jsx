'use client';
import Icon from './ui-icon';
import {createContext,useContext,useEffect,useState,useRef} from 'react';
import {resolveMedia,uploadMedia} from '../lib/media.mjs';

export const MediaTokenContext=createContext(null);
function useMedia(value){
 const token=useContext(MediaTokenContext);
 const [url,setUrl]=useState('');
 useEffect(()=>{let active=true;let blob='';resolveMedia(value,token).then(next=>{if(next.startsWith('blob:')&&value?.startsWith('media:'))blob=next;if(active)setUrl(next);else if(blob)URL.revokeObjectURL(blob);}).catch(()=>{if(active)setUrl('');});return()=>{active=false;if(blob)URL.revokeObjectURL(blob);};},[value,token]);
 return url;
}
export function MediaImage({src,alt='Question illustration',...props}){const url=useMedia(src);return url?<img src={url} alt={alt} className="question-image" {...props}/>:null;}
export function MediaPlayer({src,label='Listening recording'}){
 const url=useMedia(src);
 if(!src)return <p>No audio or video attached to this section yet.</p>;
 return <div className="audio-player"><span className="audio-player-icon"><Icon name="listening"/></span><div><small>{label}</small>{/\.(mp4|video\.webm|mov|ogv)(?:[?#]|$)/i.test(src)?<video controls preload="metadata" src={url||undefined}/>:<audio controls preload="metadata" src={url||undefined}/>}</div></div>;
}
export function Upload({token,accept='image/png,image/jpeg,image/webp',label='Upload file',onUploaded,lock,disabled=false}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const change=async e=>{
 const file=e.target.files?.[0];e.target.value='';if(!file||busy)return;
 if(lock&&!lock.acquire()){setError('Finish saving your other recording first.');return;}
 setBusy(true);setError('');
 try{onUploaded(await uploadMedia(file,token));}catch(cause){setError(cause.message);}finally{setBusy(false);lock?.release();}
 };
 return <div className="upload-control"><label className="file-uploader"><Icon name="upload"/><strong>{busy?'Saving file…':label}</strong><input type="file" accept={accept} disabled={busy||disabled} onChange={change}/></label>{error&&<p className="field-error" role="alert">{error}</p>}</div>;
}
export function Recorder({value,token,onChange,lock,preparationSeconds=0,limitSeconds=300,disabled=false}){
 const [remaining,setRemaining]=useState(0),[prepared,setPrepared]=useState(false),[recording,setRecording]=useState(false),[seconds,setSeconds]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const recorder=useRef(null),stream=useRef(null),timer=useRef(null),prep=useRef(null),alive=useRef(true),owned=useRef(false);
 const release=()=>{if(owned.current){owned.current=false;lock.release();}};
 const stop=()=>{clearInterval(timer.current);if(recorder.current?.state==='recording')recorder.current.stop();setRecording(false);};
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;clearInterval(timer.current);clearInterval(prep.current);if(recorder.current?.state==='recording')recorder.current.stop();stream.current?.getTracks().forEach(t=>t.stop());release();};},[]);
 const prepare=()=>{clearInterval(prep.current);setPrepared(false);setRemaining(preparationSeconds);let n=preparationSeconds;prep.current=setInterval(()=>{n--;setRemaining(Math.max(0,n));if(n<=0){clearInterval(prep.current);setPrepared(true);}},1000);};
 const start=async()=>{
 if(!lock.acquire()){setError('Finish saving your other recording first.');return;}owned.current=true;
 setBusy(true);setError('');clearInterval(prep.current);setRemaining(0);
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw new Error('Microphone not available');
  stream.current=await navigator.mediaDevices.getUserMedia({audio:true});
  if(!alive.current){stream.current.getTracks().forEach(t=>t.stop());release();return;}
  if(typeof MediaRecorder==='undefined')throw new Error('Audio recording is not supported in this browser');
  const mime=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4','audio/webm'].find(type=>MediaRecorder.isTypeSupported(type));
  const rec=mime?new MediaRecorder(stream.current,{mimeType:mime}):new MediaRecorder(stream.current);recorder.current=rec;const chunks=[];
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
  rec.onstop=async()=>{stream.current?.getTracks().forEach(t=>t.stop());if(!alive.current){release();return;}setBusy(true);try{const url=await uploadMedia(new Blob(chunks,{type:rec.mimeType||'audio/webm'}),token);if(alive.current)onChange({audioUrl:url});}catch(cause){if(alive.current)setError(cause.message);}finally{if(alive.current)setBusy(false);release();}};
  rec.start();setSeconds(0);setRecording(true);setBusy(false);let n=0;
  timer.current=setInterval(()=>{n++;setSeconds(n);if(n>=limitSeconds)stop();},1000);
 }catch(cause){stream.current?.getTracks().forEach(t=>t.stop());setBusy(false);release();const reason=cause instanceof Error?cause.name+': '+cause.message:'Unknown recording error';setError('Unable to start recording. Check microphone access or upload a recording instead. ('+reason+')');}
 };
 return <div className={'recorder'+(recording?' recording':'')}>
 {preparationSeconds>0&&<div><p aria-live="polite">{remaining>0?'Preparation: '+remaining+' seconds remaining':prepared?'Preparation complete. You can record your answer.':'Prepare for '+preparationSeconds+' seconds, then speak for up to '+limitSeconds+' seconds.'}</p><button className="btn btn-secondary btn-small" disabled={remaining>0||recording||busy||disabled} onClick={prepare}>Start preparation</button></div>}
 <p className="recording-description"><span className="record-icon"><Icon name="speaking"/></span><strong>{recording?'Recording your response…':'Let your voice be heard'}</strong><br/>{recording?seconds+' / '+limitSeconds+' seconds recorded':'Record your answer or upload an audio file.'}</p>
 <button className={recording?'btn btn-danger':'btn'} disabled={busy||disabled} onClick={recording?stop:start}>{recording?'Stop recording':busy?'Saving…':'Record answer'}</button>
 {error&&<p className="field-error" role="alert">{error}</p>}
 {value&&<MediaPlayer src={value} label="Your recording"/>}
 <Upload token={token} accept="audio/*" label="Or upload a recording" onUploaded={audioUrl=>onChange({audioUrl})} lock={lock} disabled={recording||busy||disabled}/>
 </div>;
}
