'use client';
import { useState,useEffect,useRef } from 'react';
import ThemedLoading,{LoadingSpinner} from '../../../components/themed-loading';
import { request } from '../../../lib/client-api.mjs';
const empty={fullName:'',email:'',phone:'',className:''};
function pendingClaim(token) {
  try {const value=JSON.parse(localStorage.getItem('ielts-claim:'+token)??'null');return value && /^[A-Za-z0-9_-]{43}$/.test(value.clientKey) && value.learner ? value : null;} catch {return null;}
}
function newKey() {return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
async function begin(token,learner) {
  const pending=pendingClaim(token)??{clientKey:newKey(),learner};
  pending.learner=learner;
  try{localStorage.setItem('ielts-claim:'+token,JSON.stringify(pending));}catch{throw new Error('Enable browser storage before starting so your session can be resumed.');}
  const result=await request('/invitations/'+encodeURIComponent(token)+'/start',{method:'POST',body:pending});
  if(typeof result.accessToken!=='string'||typeof result.attempt?._id!=='string')throw new Error('Invalid session response');
  localStorage.setItem('ielts-session:'+result.attempt._id,result.accessToken);
  return result.attempt;
}
export default function JoinForm({token}) {
  const [info,setInfo]=useState(null);
  const [learner,setLearner]=useState(empty);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const starting=useRef(false);
  const go=id=>window.location.replace('/session/'+encodeURIComponent(id));
  useEffect(()=>{
    let active=true;
    const controller=new AbortController();
    (async()=>{
      try {
        const data=await request('/invitations/'+encodeURIComponent(token),{signal:controller.signal});
        if(!active)return;
        setInfo(data);
        const id=data.invitation.id;
        let credential=null;
        try{credential=localStorage.getItem('ielts-session:'+id);}catch{}
        if(credential){
          try{const {attempt}=await request('/attempts/'+encodeURIComponent(id),{token:credential,signal:controller.signal});if(active){go(attempt._id);return;}}catch{}
        }
        if(!active)return;
        const pending=pendingClaim(token);
        if(pending&&data.invitation.claimed&&!starting.current){
          starting.current=true;setBusy(true);
          try{const attempt=await begin(token,pending.learner);if(active)go(attempt._id);}finally{starting.current=false;if(active)setBusy(false);}
        }
      }catch(cause){if(active)setError(cause.message);}finally{if(active)setLoading(false);}
    })();
    return()=>{active=false;controller.abort();};
  },[token]);
  const start=async event=>{
    event.preventDefault();if(starting.current)return;starting.current=true;setBusy(true);setError('');
    try{const attempt=await begin(token,learner);go(attempt._id);}catch(cause){setError(cause.message);}finally{starting.current=false;setBusy(false);}
  };
  const field=(name,label,props)=><div key={name}><label className="field-label" htmlFor={name}>{label}</label><input id={name} name={name} {...props} value={learner[name]} onChange={e=>setLearner(prev=>({...prev,[name]:e.target.value}))}/></div>;
  const valid=learner.fullName.trim().length>=2&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(learner.email.trim());
  return <>
    {loading&&<ThemedLoading inline message="Opening your exam…"/>}
    {info&&<><span className="eyebrow">YOUR EXAM INVITATION</span><h1>{info.exam.title}</h1><p className="guest-exam-description">{info.exam.description}</p><div className="guest-exam-skills">{info.exam.skills.map(skill=><span key={skill}>{skill}</span>)}</div>{!info.invitation.claimed&&<div className="exam-entry-rules"><strong>{info.exam.durationMinutes?info.exam.durationMinutes+' minutes · Countdown starts when you start':'No time limit'}</strong><p>Stay on the exam tab. Leaving the tab is recorded and may trigger a warning. {info.exam.durationMinutes?'When time runs out, saved answers are submitted automatically.':''}</p></div>}
      {!info.invitation.claimed?<><p>Enter your details before starting. Your answers are saved automatically. Use this browser to resume your session.</p><form onSubmit={start}>
      {field('fullName','Full name',{required:true,minLength:2,maxLength:120,autoComplete:'name'})}
      {field('email','Email',{required:true,type:'email',maxLength:254,autoComplete:'email'})}
      {field('phone','Phone (optional)',{type:'tel',maxLength:40,autoComplete:'tel'})}
      {field('className','Class (optional)',{maxLength:120})}
      <button className="btn login-submit" disabled={!valid||busy} type="submit">{busy&&<LoadingSpinner/>}{busy?'Starting…':'Start exam'}</button></form></>:<p>This link has already been used. Return to the same browser where you started to resume your exam or view your results. If its browser storage has been cleared, contact your teacher.</p>}</>}
    {error&&<p role="alert" className="field-error">{error}</p>}
  </>;
}
