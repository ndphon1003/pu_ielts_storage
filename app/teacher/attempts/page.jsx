'use client';
import Icon from '../../../components/ui-icon';
import { useState, useEffect } from 'react';
import { useTeacher, examTitle, Status, statusOf, dateLabel } from '../teacher-provider';
import { teacherRequest } from '../../../lib/client-api.mjs';
const statuses = [['ALL','All sessions'],['INVITED','Not started'],['IN_PROGRESS','In progress'],['SUBMITTED','Awaiting review'],['GRADED','Graded'],['REVOKED','Revoked']];
function average(a) {
  const scores = Object.values(a.grading?.skillScores ?? {}).filter(n=>typeof n==='number');
  return scores.length?(scores.reduce((sum,n)=>sum+n,0)/scores.length).toFixed(1):'—';
}
export default function Attempts() {
  const { exams, attempts, confirm, perform, refresh, setNotice } = useTeacher();
  const [search,setSearch] = useState('');
  const [status,setStatus] = useState('ALL');
  const [examFilter,setExamFilter] = useState('');
  const [share,setShare]=useState(null),[copying,setCopying]=useState(null);
  const copy=async url=>{
    try{await navigator.clipboard.writeText(url);setNotice('Session link copied.');}
    catch{setNotice('Select the session link and copy it manually.');}
  };
  const copySession=async a=>{
    if(copying)return;
    setCopying(a._id);
    try{await perform(async()=>{
      const {token,kind}=await teacherRequest('/attempts/'+encodeURIComponent(a._id)+'/link');
      if(typeof token!=='string'||!token)throw new Error('Invalid session link response');
      const result=kind==='RESULT';
      const url=window.location.origin+(result?'/results/':'/join/')+encodeURIComponent(token);
      setShare({id:a._id,url,result,learner:a.learner?.fullName||'Invitation not started'});
      await copy(url);
    });}finally{setCopying(null);}
  };
  useEffect(()=>{const p=new URLSearchParams(window.location.search);setStatus(p.get('status')??'ALL');setExamFilter(p.get('exam')??'');},[]);
  const filtered=attempts.filter(a=>(status==='ALL'||statusOf(a)===status)&&(!examFilter||a.examId===examFilter)&&[examTitle(exams,a.examId),a.learner?.fullName,a.learner?.email,a.learner?.className].join(' ').toLowerCase().includes(search.toLowerCase())).sort((a,b)=>b.invitedAt.localeCompare(a.invitedAt));
  const revoke=a=>confirm({title:'Revoke this session link?',message:'This stops learner access and preserves all saved answers and results.',label:'Revoke access',action:()=>perform(async()=>{await teacherRequest('/attempts/'+a._id+'/revoke',{method:'POST',body:{}});setShare(current=>current?.id===a._id?null:current);await refresh();},'Session access revoked.')});
  return <>
    <div className="page-heading"><div><span className="eyebrow">ONE RECORD PER SESSION</span><h1>Learner sessions<span className="title-dot">.</span></h1><p>Review learner details, saved answers and results for every exam link.</p></div><a className="btn" href="/teacher/exams">Export an exam link</a></div>
    {share&&attempts.some(a=>a._id===share.id&&!a.revokedAt)&&<section className="card share-link-panel" aria-label="Existing session link"><h2>{share.learner}</h2><p>{share.result?'This private, read-only result link opens the published feedback on any browser or device. Share only with that learner.':'This link opens the same session, not a new attempt. If the learner has already started, use the original browser to resume saved work or view results. Share privately with that learner.'}</p><label htmlFor="existingSessionLink">Session link</label><input id="existingSessionLink" readOnly value={share.url} onFocus={e=>e.target.select()}/><div className="table-actions"><button type="button" className="btn" onClick={()=>copy(share.url)}>Copy session link</button><button type="button" className="btn btn-secondary" onClick={()=>setShare(null)}>Close</button></div></section>}
    <div className="list-filters"><div className="input-icon session-search"><Icon name="search"/><input aria-label="Search sessions" placeholder="Search by learner, email or exam…" value={search} onChange={e=>setSearch(e.target.value)}/></div><select aria-label="Filter by status" value={status} onChange={e=>setStatus(e.target.value)}>{statuses.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><select aria-label="Filter by exam" value={examFilter} onChange={e=>setExamFilter(e.target.value)}><option value="">All exams</option>{exams.map(exam=><option key={exam._id} value={exam._id}>{exam.title}</option>)}</select></div>
    <div className="card table-wrap"><table><thead><tr><th>Learner</th><th>Exam</th><th>Status</th><th>Average band</th><th>Tab switches</th><th>Created / submitted</th><th>Actions</th></tr></thead><tbody>{filtered.map(a=><tr key={a._id}><td><strong>{a.learner?.fullName||'Invitation not started'}</strong><small>{a.learner?.email}</small><small>{a.learner?.className}</small></td><td>{examTitle(exams,a.examId)}</td><td><Status value={statusOf(a)}/></td><td><span className="table-band">{average(a)}</span></td><td>{a.status==='INVITED'?'—':(a.tabSwitchCount??0)}</td><td>{dateLabel(a.submittedAt||a.invitedAt)}</td><td><div className="table-actions"><a className="btn btn-secondary btn-small" href={'/teacher/attempts/'+a._id}>View session</a>{!a.revokedAt&&(a.status!=='INVITED'||exams.find(e=>e._id===a.examId)?.status==='PUBLISHED')&&<button type="button" className="btn btn-secondary btn-small" disabled={copying!==null} onClick={()=>copySession(a)}>{copying===a._id?'Copying…':'Copy link'}</button>}{!a.revokedAt&&<button className="text-button danger-text" onClick={()=>revoke(a)}>Revoke access</button>}</div></td></tr>)}{!filtered.length&&<tr><td colSpan={7}><div className="table-empty"><span className="empty-icon"><Icon name="attempts"/></span><h3>No sessions found.</h3><p>Try a different search or filter.</p></div></td></tr>}</tbody></table></div>
  </>;
}
