'use client';
import Icon from './ui-icon';
import {examSections,effectiveQuestions,questionFormat} from '../lib/exam-model.mjs';
export const keyQuestions=exam=>examSections(exam).filter(s=>['listening','reading'].includes(s.skill)).flatMap(s=>s.questions);
export function cleanKey(exam,key,partial=false){
 const result={};
 for(const q of keyQuestions(exam)){
  const values=Array.from({length:q.numbers.length},(_,i)=>key?.[q._id]?.[i]??'');
  const valid=q.type==='TEXT'?values.every(v=>v.split('|').every(t=>t.trim())):values.every(v=>q.options.some(o=>o.id===v))&&new Set(values).size===values.length;
  if(valid)result[q._id]=values;
  else if(!partial)return null;
 }
 return result;
}
// Count valid numbered slots, including partially completed multi-choice questions.
function slotFilled(q,values,i){
 const v=values?.[i]??'';
 return q.type==='TEXT'?v.split('|').every(t=>t.trim()):q.options.some(o=>o.id===v)&&values.filter(x=>x===v).length===1;
}
function countSlots(questions,value){
 return questions.reduce((count,q)=>count+q.numbers.filter((_,i)=>slotFilled(q,value[q._id]??[],i)).length,0);
}
function totalSlots(questions){return questions.reduce((n,q)=>n+q.numbers.length,0);}
function groupLabel(group){return questionFormat(group)?.label??'Questions';}
export default function AnswerKey({exam,value,onChange,disabled}){
 const sections=examSections(exam).filter(s=>['listening','reading'].includes(s.skill));
 const all=keyQuestions(exam),total=totalSlots(all),completed=countSlots(all,value);
 const complete=total>0&&completed===total;
 function update(q,i,v){const next=Array.from({length:q.numbers.length},(_,j)=>value[q._id]?.[j]??'');next[i]=v;onChange({...value,[q._id]:next});}
 return <div className="answer-key">
  <header className="answer-key-header">
   <div className="answer-key-heading"><span className="answer-key-icon"><Icon name="attempts"/></span><div><h2>Answer key</h2><p>Set the correct answers for automatic grading.</p></div></div>
   <div className={'answer-key-progress '+(complete?'is-complete':'')}>
    <div className="answer-key-progress-caption"><span>Answers completed</span><strong>{completed} / {total}</strong></div>
    <div role="progressbar" aria-label="Answers completed" aria-valuemin={0} aria-valuemax={Math.max(1,total)} aria-valuenow={completed} className="answer-key-progress-track"><span style={{width:(total?completed/total*100:0)+'%'}}/></div>
    <small>{complete?'All answers ready':(total-completed)+' answers remaining'}</small>
   </div>
  </header>
  <div className="answer-key-note"><Icon name="help"/><p>Separate accepted text alternatives with <code>|</code>, e.g. <strong>colour | color</strong>. For multiple-choice questions, select distinct correct options; order does not matter.</p></div>
  {sections.map(s=>{
   const count=countSlots(s.questions,value),max=totalSlots(s.questions),done=max>0&&count===max;
   return <section className="answer-key-section" key={s.id} aria-label={s.skill+' '+s.title}>
    <header className="answer-key-section-header"><span className="answer-key-section-icon"><Icon name={s.skill}/></span><div className="answer-key-section-name"><span className="answer-key-skill">{s.skill==='reading'?'Reading':'Listening'}</span><h3>{s.title}{s.skill==='reading'&&s.subtitle?' · '+s.subtitle:''}</h3></div><span className={'answer-key-section-count '+(done?'is-complete':'')}>{done&&<Icon name="check"/>}{count}/{max}</span></header>
    <div className="answer-key-columns" aria-hidden="true"><span>NO.</span><span>QUESTION</span><span>CORRECT ANSWER</span></div>
    {s.groups.map(g=><div className="answer-key-group" key={g._id}>
     <div className="answer-key-group-label">{groupLabel(g)}</div>
     {effectiveQuestions(g).map(q=><div className="answer-key-question" key={q._id}>
      <span className="answer-key-number">{q.numbers.join('–')}</span>
      <div className="answer-key-prompt">{q.content?.text?<p>{q.content.text}</p>:<p className="answer-key-placeholder">{q.numbers.length>1?'Select '+q.numbers.length+' correct options':'Answer '+q.numbers[0]}</p>}</div>
      <div className="answer-key-fields">{q.numbers.map((number,i)=>{
       const filled=slotFilled(q,value[q._id]??[],i);
       return <div className="answer-key-field" key={number}>
        {q.numbers.length>1&&<span className="answer-key-slot-label">{number}.</span>}
        {q.type==='TEXT'?<input aria-label={'Answer '+number} disabled={disabled} value={value[q._id]?.[i]??''} onChange={e=>update(q,i,e.target.value)} placeholder="Correct answer"/>:<select aria-label={'Answer '+number} disabled={disabled} value={value[q._id]?.[i]??''} onChange={e=>update(q,i,e.target.value)}><option value="">Choose correct option</option>{q.options.map(o=><option key={o.id} value={o.id} disabled={q.numbers.some((_,j)=>i!==j&&value[q._id]?.[j]===o.id)}>{o.label}{o.text?' · '+o.text:''}</option>)}</select>}
        <span className={'answer-key-field-state '+(filled?'is-complete':'')} title={filled?'Answer entered':'Answer missing'} aria-label={filled?'Answer entered':'Answer missing'}>{filled?<Icon name="check"/>:<span aria-hidden="true">–</span>}</span>
       </div>;
      })}</div>
     </div>)}
    </div>)}
   </section>;
  })}
 </div>;
}
