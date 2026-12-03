'use client';
import Icon from './ui-icon';
import TableBuilder from './table-builder';
import {isVisualTable} from '../lib/table-builder.mjs';
import {useState,useRef,useEffect,useMemo} from 'react';
import {useTeacher,ConfirmDialog} from '../app/teacher/teacher-provider';
import {teacherRequest,teacherToken} from '../lib/client-api.mjs';
import {SKILLS,QUESTION_FORMATS,WRITING_TASK_TYPES,content,examSections,examSkills,questionFormat} from '../lib/exam-model.mjs';
import {newId,newGroup,emptyExam,enableSkill,renumber,templateDriven,firstQuestionNumber,syncTemplateQuestions,setFormat,setLayout,syncPositions,addQuestion,removeQuestion,examValidationError} from '../lib/exam-editor-model.mjs';
import {Upload,MediaImage,MediaPlayer,MediaTokenContext} from './exam-media';
import {Material,Question,QuestionGroup} from './questions';
const caps=s=>s[0].toUpperCase()+s.slice(1);
const video='audio/*,video/*';
function initialize(existing,attempts){
 const e=existing?structuredClone(existing):emptyExam();
 if(existing&&(existing.status!=='DRAFT'||attempts.some(a=>a.examId===existing._id))){e._id=newId();e.title+=' — copy';e.status='DRAFT';e.createdAt=new Date().toISOString();}
 if(!existing)for(const skill of SKILLS)enableSkill(e,skill);
 return e;
}
function Attachments({value,edit,token,lock,alt='Attached image',allowAudio=true}){
 return <>
 <div className="attachments">{(value.imageUrls??[]).map((url,i)=><div key={url+'-'+i}><MediaImage src={url} alt={alt}/><button type="button" onClick={()=>edit(()=>value.imageUrls.splice(i,1))}>Remove image</button></div>)}</div>
 <Upload token={token} lock={lock} label="Upload image" onUploaded={url=>edit(()=>value.imageUrls.push(url))}/>
 {allowAudio&&<>{(value.audioUrls??[]).map((url,i)=><div key={url+'-'+i}><MediaPlayer src={url}/><button type="button" onClick={()=>edit(()=>value.audioUrls.splice(i,1))}>Remove recording</button></div>)}<Upload token={token} lock={lock} accept="audio/*" label="Upload audio" onUploaded={url=>edit(()=>value.audioUrls.push(url))}/></>}
 </>;
}
function TextField({label,value,onChange,multiline=false,...props}){return <label className="editor-field">{label}{multiline?<textarea value={value??''} onChange={e=>onChange(e.target.value)} {...props}/>:<input value={value??''} onChange={e=>onChange(e.target.value)} {...props}/>}</label>;}
function Options({values,edit,shared=false}){
 const label=shared?'Shared option text':'Option text';
 return <div>{values.map((o,i)=><div className="option-row" key={o.id}><TextField label={shared?'Shared option label':'Option label'} value={o.label} onChange={v=>edit(()=>o.label=v)}/><TextField label={label} value={o.text} onChange={v=>edit(()=>o.text=v)}/><button type="button" onClick={()=>edit(()=>values.splice(i,1))}>Remove option</button></div>)}<button type="button" onClick={()=>edit(()=>values.push({id:newId(),label:String.fromCharCode(65+values.length),text:''}))}>{shared?'Add shared option':'Add option'}</button></div>;
}
function GroupEditor({exam,group,skill,edit,remove,token,lock,setError}){
 const f=questionFormat(group),[preview,setPreview]=useState(false),[answers,setAnswers]=useState({});
 const structured=templateDriven(group),visualTable=isVisualTable(group),matching=!!f?.code.startsWith('MATCHING')&&(!group.layout||group.layout==='LIST');
 return <article className="editor-group card">
 <div className="actions"><strong>Question group · {group.questions.map(q=>q.numbers.join('–')).join(', ')}</strong><button onClick={remove}>Remove question group</button></div>
 <label className="editor-field">Question format<select value={group.formatCode??(group.type==='TEXT'?'SHORT_ANSWER':group.type)} onChange={e=>edit(()=>setFormat(exam,group,e.target.value,skill))}>{QUESTION_FORMATS.filter(f=>f.skills.includes(skill)).map(f=><option key={f.code} value={f.code}>{f.label}</option>)}</select></label>
 <label className="editor-field">Question layout<select value={group.layout??'LIST'} disabled={group.type==='MULTIPLE_CHOICE'} onChange={e=>edit(()=>setLayout(group,e.target.value))}>{[['LIST','Question list'],['INLINE','Inline completion'],['TABLE','Table'],['FLOW_CHART','Flow chart'],['DIAGRAM','Diagram / map / plan']].map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
 <TextField label="Instructions" value={group.instructions} onChange={v=>edit(()=>group.instructions=v)} multiline rows={2}/>
 <TextField label="Question group text" value={group.content.text} onChange={v=>edit(()=>group.content.text=v)} multiline rows={2}/>
 <Attachments value={group.content} edit={edit} token={token} lock={lock} alt="Question group image"/>
 {group.type==='TEXT'&&<TextField label="Word limit" type="number" min="1" max="100" value={group.wordLimit??''} onChange={v=>edit(()=>{group.wordLimit=v===''?undefined:Number(v);if(/^Write NO MORE THAN \d+ WORDS for each answer\.$/.test(group.instructions))group.instructions=v?'Write NO MORE THAN '+v+' WORDS for each answer.':'Write your answer for each question.';})}/>}
 <div className={matching?'matching-author-grid':undefined}>{f?.sharedOptions&&!f.preset&&<fieldset className={matching?'matching-author-bank':undefined}><legend>Shared answer choices</legend>{matching&&<p className="builder-hint">Create the answer cards learners can drag onto questions. Add extra options as distractors.</p>}<Options shared values={group.options??(group.options=[])} edit={edit}/></fieldset>}
 {visualTable&&<TableBuilder exam={exam} group={group} edit={edit} setError={setError}/>}
 {group.layout&&group.layout!=='LIST'&&group.layout!=='DIAGRAM'&&<details className="template-editor" open={visualTable?undefined:true}><summary>{visualTable?'Advanced template':'Edit completion template'}</summary><label className="editor-field">{group.layout==='TABLE'?'Table rows':group.layout==='FLOW_CHART'?'Flow chart steps':'Completion text'}<textarea rows={5} value={group.template??''} onChange={e=>edit(()=>{group.template=e.target.value;syncTemplateQuestions(exam,group);})} onBlur={()=>edit(()=>{if(syncTemplateQuestions(exam,group,true)==='protected')setError('A removed answer has its own prompt or attachment. Remove it explicitly or restore its number.');})}/><small>Use [number] for each answer slot, starting at [{firstQuestionNumber(exam,group)}]. Separate table columns with |.</small>{structured&&!visualTable&&<small>{group.questions.length} answer slots created.</small>}</label></details>}
 <div className={matching?'matching-author-prompts':undefined}>{matching&&<div className="matching-author-title"><span className="eyebrow">MATCHING ITEMS</span><h3>Question prompts</h3><p className="builder-hint">Each item receives one answer from the shared bank.</p></div>}{group.questions.map(q=><div className="editor-question" key={q._id}><div className="actions"><strong>Question {q.numbers.join('–')}</strong>{!visualTable&&<button onClick={()=>edit(()=>removeQuestion(exam,group,q))}>Remove question</button>}</div>
 <TextField label={'Question '+q.numbers[0]+' prompt'} value={q.content.text} onChange={v=>edit(()=>q.content.text=v)} multiline rows={2}/>
 <Attachments value={q.content} edit={edit} token={token} lock={lock}/>
 {group.type!=='TEXT'&&!f?.sharedOptions&&!f?.preset&&<Options values={q.options} edit={edit}/>}
 {group.type==='MULTIPLE_CHOICE'&&<TextField label="Required selections" type="number" min="2" max={Math.max(2,q.options.length)} value={q.requiredSelections??2} onChange={v=>edit(()=>{q.requiredSelections=Math.min(20,Math.max(2,Number(v)||2));renumber(exam);})}/>}
 {group.layout==='DIAGRAM'&&(()=>{const p=group.labelPositions?.find(p=>p.questionId===q._id);return p?<div className="option-row"><TextField label="horizontal %" type="number" min="0" max="100" value={p.x} onChange={v=>edit(()=>p.x=Number(v))}/><TextField label="Vertical %" type="number" min="0" max="100" value={p.y} onChange={v=>edit(()=>p.y=Number(v))}/></div>:<button onClick={()=>edit(()=>syncPositions(group))}>Add position</button>;})()}
 </div>)}
 {!visualTable&&<button className="btn btn-secondary btn-small" onClick={()=>edit(()=>addQuestion(exam,group))}><Icon name="plus"/>Add question</button>}</div></div>
 <details open={preview} onToggle={e=>setPreview(e.currentTarget.open)}><summary>Preview this question group</summary>{preview&&<QuestionGroup group={group} answers={answers} onChange={(id,a)=>setAnswers(prev=>({...prev,[id]:a}))} token={token} lock={lock}/>}</details>
 </article>;
}
export default function ExamEditor({id}){
 const {exams,attempts}=useTeacher(),existing=exams.find(e=>e._id===id);
 const [exam,setExam]=useState(()=>initialize(existing,attempts)),[step,setStep]=useState(0),[active,setActive]=useState(0),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[confirm,setConfirm]=useState(null),[previewAnswers,setPreviewAnswers]=useState({});
 const pending=useRef(false),allowLeave=useRef(false);
 const lock=useMemo(()=>({acquire(){if(pending.current)return false;pending.current=true;setBusy(true);return true;},release(){pending.current=false;setBusy(false);}}),[]);
 const edit=fn=>{fn();setExam(prev=>({...prev}));setDirty(true);};
 const token=teacherToken(),sections=examSections(exam),section=sections[active],skills=examSkills(exam);
 useEffect(()=>{const listener=e=>{if(!allowLeave.current&&(dirty||pending.current)){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',listener);return()=>window.removeEventListener('beforeunload',listener);},[dirty]);
 const basic=()=>!exam.title.trim()?'Give your exam a title first.':!skills.length?'Select at least one skill.':null;
 const jump=next=>{if(pending.current)return;const reason=next>step?(basic()||(next>=2?examValidationError(exam):null)):null;if(reason){setError(reason);return;}setError('');setStep(next);window.scrollTo({top:0});};
 const removeSection=()=>setConfirm({title:'Remove this section?',message:'The content of '+section.skill+' '+section.title+' will be removed from this draft.',label:'Remove section',action:()=>{edit(()=>{
 if(section.skill==='listening')exam.listening.parts=exam.listening.parts.filter(p=>p._id!==section.id);
 if(section.skill==='reading')exam.reading.passages=exam.reading.passages.filter(p=>p._id!==section.id);
 if(section.skill==='writing'){if(exam.writing.task1?._id===section.id)exam.writing.task1=null;else exam.writing.task2=null;}
 if(section.skill==='speaking'){if(section.title==='Part 1')exam.speaking.part1.topics=[];if(section.title==='Part 2'){exam.speaking.part2.cueCard=null;exam.speaking.part2.followUpQuestions=[];}if(section.title==='Part 3')exam.speaking.part3.questions=[];}
 renumber(exam);});setActive(Math.max(0,active-1));}});
 async function save(publish){
 if(pending.current)return;const reason=basic()||(publish?examValidationError(exam):null);if(reason){setError(reason);return;}
 setBusy(true);setError('');try{const payload={...exam,title:exam.title.trim(),status:publish?'PUBLISHED':'DRAFT'};const exists=/^[a-f0-9]{24}$/.test(exam._id);await teacherRequest(exists?'/exams/'+exam._id:'/exams',{method:exists?'PUT':'POST',body:payload});allowLeave.current=true;setDirty(false);window.location.assign('/teacher/exams');}catch(cause){setError(cause.message);}finally{setBusy(false);}
 }
 if(id&&!existing)return <section className="card"><h1>Exam not found</h1><a href="/teacher/exams">Back to exams</a></section>;
 const addSpeaking=()=>edit(()=>{const q={_id:newId(),content:content()};if(section.title==='Part 1'){if(!exam.speaking.part1.topics.length)exam.speaking.part1.topics.push({title:'Introduction',questions:[]});exam.speaking.part1.topics[0].questions.push(q);}else if(section.title==='Part 2')exam.speaking.part2.followUpQuestions.push(q);else exam.speaking.part3.questions.push(q);});
 const removeSpeaking=id=>edit(()=>{for(const t of exam.speaking.part1.topics)t.questions=t.questions.filter(q=>q._id!==id);exam.speaking.part2.followUpQuestions=exam.speaking.part2.followUpQuestions.filter(q=>q._id!==id);exam.speaking.part3.questions=exam.speaking.part3.questions.filter(q=>q._id!==id);setActive(Math.min(active,Math.max(0,examSections(exam).length-1)));});
 const part=section?.skill==='listening'?exam.listening.parts.find(p=>p._id===section.id):null;
 const passage=section?.skill==='reading'?exam.reading.passages.find(p=>p._id===section.id):null;
 const taskKey=section?.skill==='writing'?(exam.writing.task1?._id===section.id?'task1':'task2'):null;
 const listeningUrls=part?(exam.listening.mediaMode==='SHARED'?exam.listening.audioUrls:part.audioUrls):null;
 return <MediaTokenContext.Provider value={token}>
 <a className="back-link" href="/teacher/exams"><Icon name="back"/>Back to exams</a><div className="page-heading"><div><span className="eyebrow">MAKE ROOM FOR YOUR STUDENTS TO GROW</span><h1>{existing&&exam._id===existing._id?'Edit practice exam':'Create a new exam'}.</h1><p>{existing&&exam._id!==existing._id?'A fresh copy keeps the original exam and student history intact.':'A thoughtful practice session starts with you.'}</p></div><button className="btn btn-secondary" disabled={busy} onClick={()=>save(false)}><Icon name="save"/>Save draft</button></div>
 {error&&<p role="alert" className="field-error">{error}</p>}
 <nav className="wizard-steps" aria-label="Exam creation steps">{['Basic info','Add content','Preview','Publish'].map((label,i)=><button key={label} disabled={busy} aria-label={'Step '+(i+1)+': '+label} className={step===i?'active':step>i?'complete':undefined} aria-pressed={step===i} onClick={()=>jump(i)}><span>{step>i?<Icon name="check"/>:i+1}</span>{label}</button>)}</nav>
 {step===0&&<section className="card wizard-basic editor-basic"><div className="form-section-heading"><span className="stat-icon blue"><Icon name="exams"/></span><div><h2>Start with the basics</h2><p>Give your practice a name and choose what to focus on.</p></div></div><TextField label="Exam title" value={exam.title} onChange={v=>edit(()=>exam.title=v)}/><TextField label="Description" value={exam.description} multiline rows={4} onChange={v=>edit(()=>exam.description=v)}/><h3>Choose your skills</h3><div className="skill-selector">{SKILLS.map(s=><label key={s} className={exam[s]?'selected':undefined}><input type="checkbox" checked={!!exam[s]} onChange={()=>{edit(()=>{if(exam[s])exam[s]=null;else enableSkill(exam,s);});setActive(0);}}/><span className={'skill-icon '+s}><Icon name={s}/></span><strong>{caps(s)}</strong><span className="selection-check"><Icon name="check"/></span></label>)}</div><label className="editor-field">Cover illustration<select value={exam.cover} onChange={e=>edit(()=>exam.cover=e.target.value)}>{['mountains','forest','writing','speaking','listening'].map(c=><option key={c} value={c}>{caps(c)}</option>)}</select></label><button className="btn" onClick={()=>jump(1)}>Add content</button></section>}
 {step===1&&<div className="editor-workspace"><aside className="card editor-sections"><span className="nav-caption">EXAM CONTENT</span>{sections.map((s,i)=><div key={s.id}>{(i===0||sections[i-1].skill!==s.skill)&&<div className="workspace-skill"><Icon name={s.skill}/><strong>{caps(s.skill)}</strong></div>}<button disabled={busy} className={active===i?'active':undefined} aria-pressed={active===i} onClick={()=>setActive(i)}>{s.title}<Icon name="chevron"/></button></div>)}</aside><section className="card editor-content">
 {section?<><div className="page-heading"><h2>{caps(section.skill)} / {section.title}</h2><button disabled={busy} onClick={removeSection}>Remove section</button></div>
 {part&&<section className="card"><h3>Listening media</h3>{[['SHARED','One file for all parts'],['PER_PART','One file per part']].map(([v,label])=><label className="choice" key={v}><input type="radio" name="listening-mode" checked={exam.listening.mediaMode===v} onChange={()=>edit(()=>exam.listening.mediaMode=v)}/>{label}</label>)}{listeningUrls.map((url,i)=><div key={url}><MediaPlayer src={url}/><button onClick={()=>edit(()=>listeningUrls.splice(i,1))}>Remove media</button></div>)}<Upload token={token} lock={lock} accept={video} label="Upload Listening audio or video" onUploaded={url=>edit(()=>listeningUrls.splice(0,listeningUrls.length,url))}/></section>}
 {passage&&<section className="card"><TextField label="Passage title" value={passage.title} onChange={v=>edit(()=>passage.title=v)}/><TextField label="Passage text" value={passage.content.text} onChange={v=>edit(()=>passage.content.text=v)} multiline rows={8}/><Attachments value={passage.content} token={token} lock={lock} edit={edit}/></section>}
 {['reading','listening'].includes(section.skill)&&<>{section.groups.map(g=><GroupEditor key={g._id} exam={exam} group={g} skill={section.skill} edit={edit} remove={()=>edit(()=>{section.groups.splice(section.groups.indexOf(g),1);renumber(exam);})} token={token} lock={lock} setError={setError}/>)}<button onClick={()=>edit(()=>{section.groups.push(newGroup());renumber(exam);})}>Add question group</button></>}
 {taskKey&&<section className="card"><label className="editor-field">Writing task type<select value={exam.writing[taskKey].taskType??''} onChange={e=>edit(()=>exam.writing[taskKey].taskType=e.target.value||undefined)}><option value="">Select type</option>{WRITING_TASK_TYPES[taskKey].map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label><TextField label="Writing task prompt" value={section.content.text} multiline rows={5} onChange={v=>edit(()=>section.content.text=v)}/><Attachments value={section.content} token={token} lock={lock} edit={edit}/></section>}
 {section.skill==='speaking'&&<section className="card">{section.bulletPoints&&<TextField label="Cue card bullet points" value={section.bulletPoints.join('\n')} multiline rows={4} onChange={v=>edit(()=>exam.speaking.part2.cueCard.bulletPoints=v.split('\n'))}/>}
 {section.questions.map((q,i)=><div key={q._id}><TextField label={'Speaking question '+(i+1)} value={q.content.text} multiline rows={3} onChange={v=>edit(()=>q.content.text=v)}/><Attachments value={q.content} token={token} lock={lock} edit={edit}/>{!(section.title==='Part 2'&&i===0)&&<button onClick={()=>removeSpeaking(q._id)}>Remove question</button>}</div>)}<button onClick={addSpeaking}>Add speaking question</button></section>}
 </>:<p>No sections. Return to Basic info and select a skill.</p>}
 <div className="actions"><button onClick={()=>jump(0)}>Back</button><button disabled={busy} className="btn" onClick={()=>jump(2)}>Preview exam</button></div></section></div>}
 {step===2&&<section className="card wizard-preview"><h2>Preview exam</h2><p>{sections.reduce((n,s)=>n+s.questions.length,0)} questions · {skills.join(' · ')}</p>{sections.map(s=><details key={s.id}><summary>{caps(s.skill)} {s.title}</summary><Material value={s.content}/>{s.groups.length?s.groups.map(g=><div key={g._id}><Material value={g.content} omitFirstImage={g.layout==='DIAGRAM'}/><p>{g.instructions}</p><QuestionGroup group={g} answers={previewAnswers} onChange={(id,a)=>setPreviewAnswers(prev=>({...prev,[id]:a}))} token={token} lock={lock}/></div>):s.questions.map(q=><Question key={q._id} question={q} answer={previewAnswers[q._id]} onChange={a=>setPreviewAnswers(prev=>({...prev,[q._id]:a}))} token={token} lock={lock}/>)}</details>)}<div className="actions"><button onClick={()=>jump(1)}>Back to content</button><button className="btn" disabled={busy} onClick={()=>jump(3)}>Continue to publish</button></div></section>}
 {step===3&&<section className="card publish-panel"><span className="publish-icon"><Icon name="globe"/></span><h2>Ready to publish?</h2><p>{exam.title}</p><p>Publishing locks the exam content and allows you to export private invitation links. Save a draft to keep editing.</p><div className="actions"><button onClick={()=>jump(2)}>Back</button><button className="btn" disabled={busy} onClick={()=>save(true)}>Publish exam</button></div></section>}
 <ConfirmDialog confirmation={confirm} close={()=>setConfirm(null)} confirm={()=>{const action=confirm?.action;setConfirm(null);action?.();}}/>
 </MediaTokenContext.Provider>;
}
