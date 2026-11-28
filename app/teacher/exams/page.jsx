'use client';
import { useState } from 'react';
import { useTeacher, Status, dateLabel } from '../teacher-provider';
import { teacherRequest } from '../../../lib/client-api.mjs';
const skills = ['listening','reading','writing','speaking'];
const statuses = [['ALL','All exams'],['PUBLISHED','Published'],['DRAFT','Drafts'],['ARCHIVED','Unpublished']];
export default function Exams() {
  const { exams, attempts, refresh, perform, setNotice, confirm } = useTeacher();
  const [filter,setFilter] = useState('ALL');
  const [search,setSearch] = useState('');
  const [share,setShare] = useState(null);
  const [busy,setBusy] = useState(false);
  const filtered = exams.filter(e => (filter === 'ALL' || e.status === filter) && e.title.toLowerCase().includes(search.toLowerCase()));
  const copy = async url => {
    try { await navigator.clipboard.writeText(url); setNotice('Exam link copied.'); }
    catch { setNotice('Select the exam link above and copy it to share.'); }
  };
  const exportLink = async exam => {
    if (busy) return;
    setBusy(true);
    try { await perform(async () => {
      const result = await teacherRequest('/exams/'+exam._id+'/invitations',{method:'POST',body:{}});
      const url = window.location.origin+'/join/'+result.token;
      setShare({title:exam.title,url});
      await copy(url);
      await refresh();
    }); } finally { setBusy(false); }
  };
  const toggle = exam => {
    const unpublish = exam.status === 'PUBLISHED';
    confirm({ title:unpublish?'Unpublish this exam?':'Publish this exam?', message:unpublish?'Unused invitation links will stop working. Started sessions and answers are preserved.':'You can export a private learner link after publishing.', label:unpublish?'Unpublish':'Publish exam', action:()=>perform(async()=>{await teacherRequest('/exams/'+exam._id,{method:'PUT',body:{...exam,status:unpublish?'ARCHIVED':'PUBLISHED'}}); await refresh();},unpublish?'Exam unpublished.':'Exam published. You can now export a link.') });
  };
  const remove = exam => confirm({title:'Delete this exam?',message:exam.title+' will be removed.',label:'Delete exam',action:()=>perform(async()=>{await teacherRequest('/exams/'+exam._id,{method:'DELETE'}); await refresh();},'Exam deleted.')});
  return <>
    <div className="page-heading"><div><span className="eyebrow">YOUR EXAM LIBRARY</span><h1>Practice exams.</h1><p>Create an exam, then export a private link for each learner session.</p></div><a className="btn" href="/teacher/exams/new">Create exam</a></div>
    {share && <section className="card share-link-panel" aria-label="Exported exam link"><h2>{share.title}</h2><p>One link starts one learner session. Send this link to the learner. Export another link for another session.</p><label htmlFor="examLink">Exam link</label><input id="examLink" readOnly value={share.url} onFocus={e=>e.target.select()}/><div className="actions"><button className="btn" onClick={()=>copy(share.url)}>Copy link</button><button onClick={()=>setShare(null)}>Close</button></div></section>}
    <div className="filter-toolbar"><div className="tabs">{statuses.map(([value,label])=><button key={value} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{label}</button>)}</div><input aria-label="Search exams" placeholder="Search exams…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
    <div className="card table-wrap"><table><thead><tr><th>Exam title</th><th>Skills</th><th>Status</th><th>Sessions</th><th>Created</th><th>Actions</th></tr></thead><tbody>
      {filtered.map(exam=><tr key={exam._id}><td><strong>{exam.title}</strong></td><td>{skills.filter(s=>exam[s]).join(' · ')}</td><td><Status value={exam.status}/></td><td>{attempts.filter(a=>a.examId===exam._id).length}</td><td>{dateLabel(exam.createdAt)}</td><td><div className="actions"><button className="btn" disabled={exam.status!=='PUBLISHED'||busy} onClick={()=>exportLink(exam)}>Export link</button><a href={'/teacher/exams/'+exam._id+'/preview'} aria-label="Preview exam">Preview</a><a href={'/teacher/exams/'+exam._id+'/edit'} aria-label={exam.status==='DRAFT'?'Edit exam':'Copy and edit exam'}>{exam.status==='DRAFT'?'Edit':'Copy'}</a><button onClick={()=>toggle(exam)}>{exam.status==='PUBLISHED'?'Unpublish exam':'Publish exam'}</button><button onClick={()=>remove(exam)}>Delete exam</button></div></td></tr>)}
      {!filtered.length&&<tr><td colSpan={6}>No exams found. Create an exam or try another filter.</td></tr>}
    </tbody></table></div>
  </>;
}
