'use client';
import Icon from '../../../components/ui-icon';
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
      setShare({examId:exam._id,title:exam.title,url});
      await copy(url);
      await refresh();
    }); } finally { setBusy(false); }
  };
  const toggle = exam => {
    if(exam.status==='DRAFT'&&(exam.reading||exam.listening)){window.location.assign('/teacher/exams/'+exam._id+'/edit');return;}
    const unpublish = exam.status === 'PUBLISHED';
    confirm({ title:unpublish?'Unpublish this exam?':'Publish this exam?', message:unpublish?'Unused invitation links will stop working. Started sessions and answers are preserved.':'You can export a private learner link after publishing.', label:unpublish?'Unpublish':'Publish exam', action:()=>perform(async()=>{await teacherRequest('/exams/'+exam._id,{method:'PUT',body:{...exam,status:unpublish?'ARCHIVED':'PUBLISHED'}}); await refresh();},unpublish?'Exam unpublished.':'Exam published. You can now export a link.') });
  };
  const remove = exam => {
    const count=attempts.filter(a=>a.examId===exam._id).length;
    confirm({title:'Permanently delete this exam?',message:exam.title+' and all '+count+' associated learner session(s), answers, scores and feedback will be permanently deleted. All invitation links will stop working. This cannot be undone.',label:'Delete exam',action:()=>perform(async()=>{
      await teacherRequest('/exams/'+exam._id,{method:'DELETE'});
      setShare(current=>current?.examId===exam._id?null:current);
      await refresh();
    },'Exam and all associated sessions deleted.')});
  };
  return <>
    <div className="page-heading"><div><span className="eyebrow">YOUR EXAM LIBRARY</span><h1>Practice exams<span className="title-dot">.</span></h1><p>Create an exam, then export a private link for each learner session.</p></div><a className="btn" href="/teacher/exams/new"><Icon name="plus"/>Create exam</a></div>
    {share && <section className="card share-link-panel" aria-label="Exported exam link"><h2>{share.title}</h2><p>One link starts one learner session. Send this link to the learner. Export another link for another session.</p><label htmlFor="examLink">Exam link</label><input id="examLink" readOnly value={share.url} onFocus={e=>e.target.select()}/><div className="table-actions"><button className="btn" onClick={()=>copy(share.url)}>Copy link</button><button className="btn btn-secondary" onClick={()=>setShare(null)}>Close</button></div></section>}
    <div className="exam-filter-toolbar"><div className="exam-status-filter" role="group" aria-label="Filter exams by status">{statuses.map(([value,label])=><button type="button" key={value} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{label}</button>)}</div><div className="input-icon search-field"><Icon name="search"/><input aria-label="Search exams" placeholder="Search exams…" value={search} onChange={e=>setSearch(e.target.value)}/></div></div>
    <div className="card table-wrap"><table className="exam-list-table"><thead><tr><th>Exam title</th><th>Skills</th><th>Status</th><th>Sessions</th><th>Created</th><th>Actions</th></tr></thead><tbody>
      {filtered.map(exam=><tr key={exam._id}><td><strong>{exam.title}</strong></td><td><div className="skill-list">{skills.filter(s=>exam[s]).map(s=><span className={"skill-badge "+s} title={s} key={s}><Icon name={s}/>{s[0].toUpperCase()+s.slice(1)}</span>)}</div></td><td><Status value={exam.status}/></td><td>{attempts.filter(a=>a.examId===exam._id).length}</td><td>{dateLabel(exam.createdAt)}</td><td><div className="table-actions"><button className="btn btn-small" disabled={exam.status!=='PUBLISHED'||busy} onClick={()=>exportLink(exam)}>Export link</button><a className="icon-button" href={'/teacher/exams/'+exam._id+'/preview'} aria-label="Preview exam" title="Preview exam"><Icon name="eye"/></a><a className="icon-button" href={'/teacher/exams/'+exam._id+'/edit'} aria-label={exam.status==='DRAFT'?'Edit exam':'Copy and edit exam'} title={exam.status==='DRAFT'?'Edit exam':'Copy and edit exam'}><Icon name="writing"/></a><button className="icon-button" aria-label={exam.status==='PUBLISHED'?'Unpublish exam':'Publish exam'} title={exam.status==='PUBLISHED'?'Unpublish exam':'Publish exam'} onClick={()=>toggle(exam)}><Icon name="globe"/></button><button className="icon-button danger-icon" aria-label="Delete exam" title="Delete exam" onClick={()=>remove(exam)}><Icon name="trash"/></button></div></td></tr>)}
      {!filtered.length&&<tr><td colSpan={6}><div className="table-empty"><span className="empty-icon"><Icon name="exams"/></span><h3>No exams found</h3><p>Create an exam or try another filter.</p><a className="btn btn-secondary" href="/teacher/exams/new">Create exam</a></div></td></tr>}
    </tbody></table></div>
  </>;
}
