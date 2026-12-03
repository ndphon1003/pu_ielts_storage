'use client';
import {effectiveQuestions,questionFormat} from '../lib/exam-model.mjs';
import {MediaImage,MediaPlayer,Recorder} from './exam-media';
const words=text=>text?.trim().split(/\s+/).filter(Boolean).length??0;
export function Material({value,omitFirstImage=false}){
 return <>{value?.text&&<p className="passage-text">{value.text}</p>}{(value?.imageUrls??[]).slice(omitFirstImage?1:0).map((src,i)=><MediaImage key={i} src={src}/>)}{(value?.audioUrls??[]).map((src,i)=><MediaPlayer key={i} src={src} label="Question recording"/>)}</>;
}
export function Question({question:q,answer={},onChange=()=>{},compact=false,readOnly=false,token,lock}){
 const selected=answer.selectedOptionIds??[],label='Answer '+q.numbers.join('-'),limit=q.requiredSelections||2;
 return <div id={'question-'+q._id} className={'question'+(compact?' compact-question':'')}>
 {q.type!=='ESSAY'&&!compact&&<div className="question-label"><strong className="question-number">{q.numbers.join('–')}</strong> <span>{q.content.text}</span></div>}
 {(q.content.imageUrls??[]).map((src,i)=><MediaImage key={i} src={src}/>)}{(q.content.audioUrls??[]).map((src,i)=><MediaPlayer key={i} src={src} label="Question audio"/>)}
 {q.type==='TEXT'&&<><input className="answer-input" aria-label={label} value={answer.text??''} readOnly={readOnly} placeholder="Your answer" autoComplete="off" onChange={e=>onChange({text:e.target.value})}/>{q.wordLimit&&<small className={words(answer.text)>q.wordLimit?'field-error':''}>{words(answer.text)}/{q.wordLimit} words</small>}</>}
 {q.type==='SINGLE_CHOICE'&&compact&&<select aria-label={label} disabled={readOnly} value={selected[0]??''} onChange={e=>onChange({selectedOptionIds:e.target.value?[e.target.value]:[]})}><option value="">{q.numbers[0]}. Choose</option>{q.options.map(o=><option value={o.id} key={o.id}>{o.label}{o.text?' · '+o.text:''}</option>)}</select>}
 {(q.type==='MULTIPLE_CHOICE'||(q.type==='SINGLE_CHOICE'&&!compact))&&<div className="choice-options">{q.options.map(o=><label className={'choice'+(selected.includes(o.id)?' selected':'')} key={o.id}><input type={q.type==='MULTIPLE_CHOICE'?'checkbox':'radio'} name={q._id} value={o.id} checked={selected.includes(o.id)} disabled={readOnly||(q.type==='MULTIPLE_CHOICE'&&!selected.includes(o.id)&&selected.length>=limit)} onChange={()=>onChange({selectedOptionIds:q.type==='SINGLE_CHOICE'?[o.id]:selected.includes(o.id)?selected.filter(id=>id!==o.id):[...selected,o.id]})}/>{o.label}{o.text?' · '+o.text:''}</label>)}{q.type==='MULTIPLE_CHOICE'&&<small>Choose {limit} answers.</small>}</div>}
 {q.type==='ESSAY'&&<div className="writing-editor"><div className="editor-toolbar"><span>Your response</span><span>IELTS Writing</span></div><textarea className="essay-answer" aria-label={'Writing response for Task '+q.numbers[0]} value={answer.text??''} readOnly={readOnly} onChange={e=>onChange({text:e.target.value})} placeholder="Start writing here. Take a moment to organise your ideas…"/><div className="editor-footer"><strong>{words(answer.text)} words</strong></div></div>}
 {q.type==='AUDIO'&&(readOnly?(answer.audioUrl?<MediaPlayer src={answer.audioUrl} label="Speaking response"/>:<p>No answer submitted</p>):<Recorder value={answer.audioUrl} token={token} lock={lock} preparationSeconds={q.preparationSeconds||0} limitSeconds={q.recordingLimitSeconds||300} onChange={onChange}/>)}
 </div>;
}
export function QuestionGroup({group,answers={},onChange=()=>{},readOnly=false,token,lock}){
 const qs=effectiveQuestions(group),shared=!!questionFormat(group)?.sharedOptions;
 const render=(q,compact=false)=><Question key={q._id} question={q} answer={answers[q._id]} compact={compact} readOnly={readOnly} onChange={a=>onChange(q._id,a)} token={token} lock={lock}/>;
 return <div className="question-group">
 {shared&&<div className="shared-choice-bank" aria-label="Shared answer choices">{qs[0]?.options.map(o=><p key={o.id}><strong>{o.label}.</strong> {o.text}</p>)}</div>}
 {(!group.layout||group.layout==='LIST')?qs.map(q=><div key={q._id}>{shared&&<p><strong>{q.numbers[0]}.</strong> {q.content.text}</p>}{render(q,shared)}</div>):group.layout==='DIAGRAM'?<div className="labelled-diagram"><MediaImage src={group.content.imageUrls[0]} alt="Map, plan or diagram to label"/>{(group.labelPositions??[]).map(pos=>{const q=qs.find(q=>q._id===pos.questionId);return q&&<div className="diagram-answer" key={q._id} style={{left:'clamp(0px, '+pos.x+'%, calc(100% - 7rem))',top:'clamp(0px, '+pos.y+'%, calc(100% - 3rem))'}}>{render(q,true)}</div>;})}</div>:<div className={'completion-layout '+(group.layout==='TABLE'?'completion-table':group.layout==='FLOW_CHART'?'completion-flow':'')} role={group.layout==='TABLE'?'table':undefined}>{(group.template??'').split('\n').map((row,i)=><div key={i} className="completion-row" role={group.layout==='TABLE'?'row':undefined}>{(group.layout==='TABLE'?row.split('|'):[row]).map((cell,j)=><div key={j} className="completion-cell" role={group.layout==='TABLE'?'cell':undefined}>{cell.split(/(\[\d+\])/g).map((part,k)=>{const match=/^\[(\d+)\]$/.exec(part);const q=match&&qs.find(q=>q.numbers[0]===Number(match[1]));return q?<span key={k} className="inline-answer"><strong>{q.numbers[0]}.</strong>{render(q,true)}</span>:<span key={k}>{part}</span>;})}</div>)}</div>)}</div>}
 </div>;
}
