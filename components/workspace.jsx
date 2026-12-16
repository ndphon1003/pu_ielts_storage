'use client';
import Icon from './ui-icon';
import ThemedLoading from './themed-loading';
import {ThemeSidebarArt} from './theme-decoration';
import ReadingSplitHandle from './reading-split';
import {useState,useEffect,useRef,useMemo} from 'react';
import {request,teacherToken} from '../lib/client-api.mjs';
import {emptyAnswers,examSections,hasAnswer} from '../lib/exam-model.mjs';
import {Question,QuestionGroup,Material} from './questions';
import FormattedText from './formatted-text';
import {useReadingHighlights,HighlightToolbar} from './reading-highlights';
import {MediaPlayer,MediaTokenContext} from './exam-media';
import {ConfirmDialog} from '../app/teacher/teacher-provider';

export default function Workspace({id,preview=false}){
 const [exam,setExam]=useState(null),[answers,setAnswers]=useState(emptyAnswers),[elapsed,setElapsed]=useState(0),[active,setActive]=useState(0),[saving,setSaving]=useState(false),[dirty,setDirty]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[confirm,setConfirm]=useState(null),[nav,setNav]=useState(false);
 const [remaining,setRemaining]=useState(null),[tabSwitchCount,setTabSwitchCount]=useState(0),[tabWarning,setTabWarning]=useState(false),[timeExpired,setTimeExpired]=useState(false);
 const [readingWidth,setReadingWidth]=useState(50),readingContainer=useRef(null),highlightContainer=useRef(null);
 const state=useRef({answers:emptyAnswers(),elapsed:0,version:0,saved:0,submitted:false,submitting:false,token:null,ready:false,deadline:null,serverAt:0,clockAt:0,tabSwitchCount:0,hidden:false,expired:false,expiryRequest:false,leaving:false}),queue=useRef(Promise.resolve(true)),debounce=useRef(null),pending=useRef(false),alive=useRef(true);
 const lock=useMemo(()=>({acquire(){if(pending.current)return false;pending.current=true;return true;},release(){pending.current=false;}}),[]);
 useEffect(()=>{
  alive.current=true;const controller=new AbortController();let timer;
  (async()=>{try{
   const token=preview?teacherToken():localStorage.getItem('ielts-session:'+id);
   if(!token){window.location.replace(preview?'/login?returnUrl='+encodeURIComponent(window.location.pathname):'/session-unavailable');return;}
   state.current.token=token;
   let examId=id;
   if(!preview){const {attempt,serverNow}=await request('/attempts/'+encodeURIComponent(id),{token,signal:controller.signal});if(!alive.current)return;if(attempt.status!=='IN_PROGRESS'){window.location.replace('/session/'+encodeURIComponent(id)+'/results');return;}examId=attempt.examId;state.current.answers=structuredClone(attempt.answers??emptyAnswers());state.current.elapsed=attempt.elapsedSeconds??0;setAnswers(state.current.answers);setElapsed(state.current.elapsed);state.current.deadline=attempt.deadlineAt?Date.parse(attempt.deadlineAt):null;state.current.serverAt=serverNow?Date.parse(serverNow):Date.now();state.current.clockAt=performance.now();try{state.current.tabSwitchCount=Math.max(attempt.tabSwitchCount??0,Math.min(100000,Number(localStorage.getItem('ielts-tab-count:'+id))||0));}catch{state.current.tabSwitchCount=attempt.tabSwitchCount??0;}setTabSwitchCount(state.current.tabSwitchCount);}
   const result=await request('/exams/'+encodeURIComponent(examId),{token,signal:controller.signal});if(!alive.current)return;setExam(result.exam);state.current.ready=true;
   if(!preview){
    let last=Date.now();
    const tick=()=>{
     const s=state.current;if(s.submitted||s.leaving)return;
     const now=Date.now();
     if(s.deadline!==null){
      const left=Math.max(0,Math.ceil((s.deadline-s.serverAt-(performance.now()-s.clockAt))/1000));setRemaining(left);
      if(left===0&&!s.expiryRequest){s.expired=true;setTimeExpired(true);setConfirm(null);void expireSession();}
      else if(left>0&&left<=3&&s.version!==s.saved&&!s.submitting)void save(false);
     }else if(now-last>=1000){s.elapsed+=Math.floor((now-last)/1000);last=now;setElapsed(s.elapsed);}
    };
    tick();timer=setInterval(tick,500);
   }else if(result.exam.durationMinutes)setRemaining(result.exam.durationMinutes*60);
  }catch(cause){if(alive.current&&!controller.signal.aborted){if(cause.status===401||cause.status===404)window.location.replace(preview?'/login?returnUrl='+encodeURIComponent(window.location.pathname):'/session-unavailable');else setError(cause.message);}}})();
  const visibility=()=>{const s=state.current;if(preview||!s.ready||s.submitted||s.submitting||s.expired||s.leaving)return;if(document.visibilityState==='hidden'&&!s.hidden){s.hidden=true;s.tabSwitchCount=Math.min(100000,s.tabSwitchCount+1);setTabSwitchCount(s.tabSwitchCount);setTabWarning(true);try{localStorage.setItem('ielts-tab-count:'+id,String(s.tabSwitchCount));}catch{}s.version++;setDirty(true);void save(false);}else if(document.visibilityState==='visible'){s.hidden=false;if(s.version!==s.saved)void save(false);}};
  document.addEventListener('visibilitychange',visibility);
  const unload=e=>{if(!state.current.submitted&&!state.current.expired&&(state.current.version!==state.current.saved||pending.current)){e.preventDefault();e.returnValue='';}};
  window.addEventListener('beforeunload',unload);return()=>{alive.current=false;controller.abort();clearInterval(timer);clearTimeout(debounce.current);window.removeEventListener('beforeunload',unload);document.removeEventListener('visibilitychange',visibility);};
 },[id,preview]);
 const sections=useMemo(()=>exam?examSections(exam):[],[exam]),section=sections[active];
 const canHighlight=section?.skill==='reading'||section?.skill==='listening';
 const highlights=useReadingHighlights({containerRef:highlightContainer,sessionId:id,sectionId:section?.id,enabled:canHighlight,blocked:!!confirm,preview});
 const total=sections.reduce((n,s)=>n+s.questions.length,0),answered=sections.reduce((n,s)=>n+s.questions.filter(q=>hasAnswer(answers[s.skill]?.[q._id])).length,0);
 function openResults(){const s=state.current;s.submitted=true;s.saved=s.version;setDirty(false);try{localStorage.removeItem('ielts-tab-count:'+id);}catch{}window.location.replace('/session/'+encodeURIComponent(id)+'/results');}
 async function expireSession(){const s=state.current;if(s.expiryRequest||s.submitted||s.submitting)return;s.expiryRequest=true;clearTimeout(debounce.current);setSaving(true);try{await queue.current;const {attempt}=await request('/attempts/'+encodeURIComponent(id),{token:s.token});if(attempt.status!=='IN_PROGRESS')openResults();else s.expiryRequest=false;}catch(cause){setError('Time is up. Reconnecting to submit your saved answers…');s.expiryRequest=false;}finally{setSaving(false);}}
 function save(show=false){
  clearTimeout(debounce.current);if(preview||!state.current.ready||state.current.submitted||state.current.expired)return Promise.resolve(true);
  const job=async()=>{if(state.current.submitted||state.current.submitting||state.current.expired)return true;const {answers,elapsed,version,token,tabSwitchCount}=state.current;setSaving(true);
   try{const {attempt}=await request('/attempts/'+encodeURIComponent(id)+'/progress',{method:'PUT',token,body:{answers,elapsedSeconds:elapsed,tabSwitchCount}});if(attempt.status!=='IN_PROGRESS'){openResults();return false;}state.current.saved=version;setDirty(state.current.version!==version);if(show)setNotice('Progress saved. You can pick up right here next time.');return true;}
   catch(cause){setError(cause.message);return false;}finally{setSaving(false);}
  };
  queue.current=queue.current.then(job,job);return queue.current;
 }
 function update(questionId,answer){if(state.current.submitted||state.current.submitting||state.current.expired)return;const skill=section.skill;const next={...state.current.answers,[skill]:{...state.current.answers[skill],[questionId]:answer}};state.current.answers=next;setAnswers(next);
  if(!preview){state.current.version++;setDirty(true);clearTimeout(debounce.current);debounce.current=setTimeout(()=>save(false),350);}
 }
 const ready=()=>{if(pending.current){setError('Stop your recording and wait for it to save before leaving this section.');return false;}return true;};
 async function go(index){if(index<0||index>=sections.length||!ready())return;if(await save()){setActive(index);setNav(false);window.scrollTo({top:0,behavior:'smooth'});}}
 async function leave(e){e.preventDefault();if(!ready()||state.current.expired)return;if(await save()){state.current.leaving=true;window.location.assign(preview?'/teacher/exams':'/');}}
 async function submit(){if(!ready()||state.current.submitting||state.current.expired)return;state.current.submitting=true;setConfirm(null);clearTimeout(debounce.current);setSaving(true);await queue.current;setSaving(true);try{const s=state.current;await request('/attempts/'+encodeURIComponent(id)+'/submit',{method:'POST',token:s.token,body:{answers:s.answers,elapsedSeconds:s.elapsed,tabSwitchCount:s.tabSwitchCount}});openResults();}catch(cause){setError(cause.message);}finally{state.current.submitting=false;setSaving(false);}}
 if(!exam)return error?<main className="public-home"><section className="card"><p role="alert">{error}</p></section></main>:<ThemedLoading message="Opening your practice…"/>;
 const clockSeconds=remaining??elapsed;
 const clock=[Math.floor(clockSeconds/3600),Math.floor(clockSeconds/60)%60,clockSeconds%60].map(n=>String(n).padStart(2,'0')).join(':');
 return <MediaTokenContext.Provider value={state.current.token}><div className={'focus-layout'+(section?.skill==='reading'?' focus-reading-layout':'')}><header className="focus-header"><div><a className="back-link" href={preview?'/teacher/exams':'/'} onClick={leave}><Icon name="back"/><span>{preview?'Back to exams':'Back to home'}</span></a><span className="focus-divider"/><span className="focus-brand"><Icon name="cap"/></span><strong>{exam.title}</strong>{preview&&<span className="status-badge draft">Preview</span>}</div><div><span className="save-status"><Icon name={saving?'clock':dirty?'writing':'check'}/>{saving?'Saving…':dirty?'Unsaved changes':preview?'Preview mode':'All changes saved'}</span>{!preview&&<span className={'exam-tab-count '+(tabSwitchCount?'has-switches':'')} title="Recorded tab switches"><Icon name="eye"/><span>Tab switches: {tabSwitchCount}</span></span>}<span className={'exam-timer '+(remaining!==null&&remaining<=300?'timer-urgent':'')} aria-label={remaining===null?'Elapsed time':'Time remaining'}><Icon name="clock"/>{clock}</span><button className="icon-button mobile-menu" onClick={()=>setNav(!nav)} aria-label="Toggle exam navigation"><Icon name="menu"/></button></div></header>
 <div className="focus-body"><aside className={'focus-sidebar'+(nav?' open':'')}><span className="nav-caption">YOUR PRACTICE</span><nav className="question-navigation">{sections.map((s,i)=><div key={s.id}>{(i===0||sections[i-1].skill!==s.skill)&&<div className="workspace-skill"><Icon name={s.skill}/><strong>{s.skill[0].toUpperCase()+s.skill.slice(1)}</strong></div>}<button className={active===i?'active':undefined} aria-current={active===i?'step':undefined} onClick={()=>go(i)}>{s.title}</button></div>)}</nav><div className="theme-exam-sidebar-footer"><ThemeSidebarArt/><div className="workspace-progress"><div><strong>Your progress</strong><span>{answered}/{total}</span></div><div className="mini-bar" role="progressbar" aria-label="Your progress" aria-valuenow={answered} aria-valuemax={total||1} aria-valuemin={0}><span style={{width:(total?answered/total*100:0)+'%'}}/></div><p>One question at a time.<br/>You're doing great.</p></div></div></aside>
 <main id="main-content" className="workspace-main">
 {tabWarning&&!timeExpired&&<div className="exam-tab-warning" role="alert"><Icon name="help"/><div><strong>Tab switch recorded</strong><p>You left the exam tab. Stay on this page while taking the exam. Recorded tab switches: {tabSwitchCount}.</p></div><button type="button" className="icon-button" aria-label="Dismiss tab warning" onClick={()=>setTabWarning(false)}><Icon name="close"/></button></div>}
 {timeExpired&&<div className="exam-time-overlay" role="alert"><section className="card"><Icon name="clock"/><h2>Time is up</h2><p>Submitting your last saved answers. You can no longer edit this exam.</p>{error&&<p>{error}</p>}</section></div>}

 {error&&<p role="alert" className="field-error">{error}</p>}{notice&&<p role="status" className="notice">{notice}</p>}
 {section?<><div className="workspace-heading"><div><span className="eyebrow">{section.skill.toUpperCase()} PRACTICE</span><h1>{section.skill[0].toUpperCase()+section.skill.slice(1)} <span className="muted">/</span> {section.title}</h1><p>{section.subtitle}</p></div><span className={'workspace-skill-icon '+section.skill}><Icon name={section.skill}/></span></div>{canHighlight&&<HighlightToolbar tools={highlights}/>}<div ref={highlightContainer} className={'highlight-content highlight-mode-'+highlights.mode}><div className={section.skill==='reading'?'reading-workspace reading-split':''} ref={section.skill==='reading'?readingContainer:undefined} style={section.skill==='reading'?{'--passage-width':readingWidth+'fr','--questions-width':(100-readingWidth)+'fr'}:undefined}>
 {section.skill==='reading'&&<><article key={section.id} tabIndex={0} className="reading-passage card" data-highlight-block="passage" aria-label="Reading passage"><span className="eyebrow">READING PASSAGE</span><h2>{section.subtitle}</h2><Material value={section.content}/></article><ReadingSplitHandle value={readingWidth} onChange={setReadingWidth} containerRef={readingContainer}/></>}
 <div key={section.id} className="workspace-questions" tabIndex={section.skill==='reading'?0:undefined} role={section.skill==='reading'?'region':undefined} aria-label={section.skill==='reading'?'Reading questions':undefined}>{section.skill==='listening'&&<MediaPlayer src={section.content.audioUrls[0]} label={'Recording · '+section.title}/>}
 {(section.skill==='writing'||section.bulletPoints)&&<section className={'prompt-box'+(section.skill==='writing'?' writing-prompt':'')}><span className="eyebrow">{section.skill==='writing'?'YOUR TASK':'YOUR CUE CARD'}</span><Material value={section.content}/>{section.bulletPoints&&<ul>{section.bulletPoints.map((p,i)=><li key={i}>{p}</li>)}</ul>}</section>}
 {section.groups.length?section.groups.map(g=><section className="question-section" key={g._id} data-highlight-block={'group:'+g._id}><div className="group-instructions"><span className="eyebrow">QUESTIONS {g.questions[0]?.numbers?.[0]}–{g.questions.at(-1)?.numbers?.at(-1)}</span><Material value={g.content} omitFirstImage={g.layout==='DIAGRAM'}/><FormattedText className="formatted-instructions" value={g.instructions}/></div><QuestionGroup group={g} answers={answers[section.skill]} onChange={update} token={state.current.token} lock={lock}/></section>):section.questions.map(q=><section className="question-section" key={q._id} data-highlight-block={'question:'+q._id}><Question question={q} omitMedia={section.skill==='writing'} answer={answers[section.skill]?.[q._id]} onChange={a=>update(q._id,a)} token={state.current.token} lock={lock}/></section>)}</div></div></div>
 <nav className="question-pagination" aria-label="Question overview"><span>Question overview</span>{section.questions.map(q=><a key={q._id} className={hasAnswer(answers[section.skill]?.[q._id])?'answered':''} href={'#question-'+q._id}>{q.numbers.join('–')}</a>)}</nav></>:<p>This exam is still taking shape.</p>}
 <footer className="workspace-actions"><button className="btn btn-secondary" disabled={preview||saving} onClick={()=>ready()&&save(true)}><Icon name="save"/>Save progress</button><div><button className="btn btn-secondary" disabled={active===0||saving} onClick={()=>go(active-1)}>Previous</button>{active<sections.length-1?<button className="btn" disabled={saving} onClick={()=>go(active+1)}>Next section</button>:preview?<a className="btn" href="/teacher/exams" onClick={leave}>Close preview</a>:<button className="btn" disabled={saving} onClick={()=>ready()&&setConfirm({title:'Ready to hand it in?',message:total>answered?'You have '+(total-answered)+' unanswered questions. Your answers cannot be changed after submission.':'Your answers cannot be changed after submission.',label:'Submit exam'})}>Submit exam</button>}</div></footer>
 </main></div><ConfirmDialog confirmation={confirm} close={()=>setConfirm(null)} confirm={submit}/></div></MediaTokenContext.Provider>;
}
