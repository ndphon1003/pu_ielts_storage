'use client';
import {examSections} from '../lib/exam-model.mjs';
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
export default function AnswerKey({exam,value,onChange,disabled}){
 const sections=examSections(exam).filter(s=>['listening','reading'].includes(s.skill));
 const all=keyQuestions(exam),total=all.reduce((n,q)=>n+q.numbers.length,0);
 const completed=all.filter(q=>value[q._id]?.length===q.numbers.length&&value[q._id].every(v=>v.trim())).reduce((n,q)=>n+q.numbers.length,0);
 function update(q,i,v){const next=Array.from({length:q.numbers.length},(_,j)=>value[q._id]?.[j]??'');next[i]=v;onChange({...value,[q._id]:next});}
 return <div className="answer-key"><h2>Answer key</h2><p>{completed} / {total} answer slots filled. Enter accepted text alternatives separated by |. For multiple choice, select one distinct correct option per number; order does not matter.</p>
 {sections.map(s=><section className="card answer-key-section" key={s.id}><h3>{s.skill==='reading'?'Reading':'Listening'} · {s.title}</h3>
 {s.questions.map(q=><div className="answer-key-question" key={q._id}>{q.content?.text&&<p>{q.content.text}</p>}{q.numbers.map((number,i)=><label className="editor-field" key={number}>Answer {number}
 {q.type==='TEXT'?<input disabled={disabled} value={value[q._id]?.[i]??''} onChange={e=>update(q,i,e.target.value)} placeholder="Correct answer | alternative"/>:<select disabled={disabled} value={value[q._id]?.[i]??''} onChange={e=>update(q,i,e.target.value)}><option value="">Choose correct option</option>{q.options.map(o=><option key={o.id} value={o.id} disabled={q.numbers.some((_,j)=>i!==j&&value[q._id]?.[j]===o.id)}>{o.label}{o.text?' · '+o.text:''}</option>)}</select>}</label>)}</div>)}</section>)}</div>;
}
