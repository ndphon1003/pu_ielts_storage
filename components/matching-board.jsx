'use client';
import {useState} from 'react';
import Icon from './ui-icon';
import {MediaImage,MediaPlayer} from './exam-media';
export default function MatchingBoard({group,questions,answers,onChange,readOnly}){
 const [picked,setPicked]=useState(null);
 const pool=[...new Map(questions.flatMap(q=>q.options??[]).map(o=>[o.id,o])).values()];
 const assign=(q,id)=>{
   if(readOnly||!q.options.some(o=>o.id===id))return;
   onChange(q._id,{selectedOptionIds:[id]});setPicked(null);
 };
 const drop=(event,q)=>{
   event.preventDefault();
   try{const payload=JSON.parse(event.dataTransfer.getData('application/x-ielts-matching'));if(payload.group===group._id)assign(q,payload.option);}catch{}
 };
 return <section className="matching-board" aria-label="Matching questions">
 <div className="matching-bank"><div className="matching-heading"><span className="eyebrow">ANSWER BANK</span><h3>Choose a matching option</h3>{!readOnly&&<p>Drag a card to a question, or tap a card and then tap a question. Options can be reused.</p>}</div>
 <div className="matching-cards" aria-label="Shared answer choices">{pool.map(o=><button key={o.id} type="button" className={'matching-option'+(picked===o.id?' picked':'')} disabled={readOnly} aria-pressed={picked===o.id} draggable={!readOnly} onClick={()=>setPicked(picked===o.id?null:o.id)} onDragEnd={()=>setPicked(null)} onDragStart={e=>{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('application/x-ielts-matching',JSON.stringify({group:group._id,option:o.id}));setPicked(o.id);}}><span className="matching-letter">{o.label}</span><span>{o.text}</span>{!readOnly&&<span className="matching-grip" aria-hidden="true">⋮⋮</span>}</button>)}</div></div>
 <div className="matching-prompts"><div className="matching-heading"><span className="eyebrow">QUESTIONS</span><h3>Match each item</h3></div>
 {questions.map(q=>{const selected=answers[q._id]?.selectedOptionIds?.[0]??'',choice=q.options.find(o=>o.id===selected),eligible=picked&&q.options.some(o=>o.id===picked);return <article key={q._id} id={'question-'+q._id} className="matching-question">
 <div className="matching-prompt-title"><span className="question-number">{q.numbers.join('–')}</span><span>{q.content.text}</span></div>
 {(q.content.imageUrls??[]).map((url,i)=><MediaImage key={i} src={url}/>)}{(q.content.audioUrls??[]).map((url,i)=><MediaPlayer key={i} src={url}/>)}
 <div className={'matching-target'+(choice?' filled':'')+(eligible?' ready':'')} onDragOver={e=>{if(!readOnly){e.preventDefault();e.dataTransfer.dropEffect='copy';}}} onDrop={e=>drop(e,q)}>
 {readOnly?<span>{choice?choice.label+' · '+choice.text:'No answer submitted'}</span>:<><button type="button" className="matching-drop-button" aria-disabled={!eligible} onClick={()=>{if(eligible)assign(q,picked);}} aria-label={'Place selected option in answer '+q.numbers.join('-')}>{choice?<><span className="matching-letter">{choice.label}</span><span>{choice.text}</span></>:<><Icon name="plus"/><span>{eligible?'Place selected card here':'Drop an option here'}</span></>}</button>{choice&&<button type="button" className="icon-button" aria-label={'Clear answer '+q.numbers.join('-')} onClick={()=>onChange(q._id,{selectedOptionIds:[]})}><Icon name="close"/></button>}</>}
 </div>
 {!readOnly&&<select aria-label={'Answer '+q.numbers.join('-')} value={selected} onChange={e=>{if(e.target.value)assign(q,e.target.value);else onChange(q._id,{selectedOptionIds:[]});}}><option value="">Choose an option</option>{q.options.map(o=><option key={o.id} value={o.id}>{o.label}{o.text?' · '+o.text:''}</option>)}</select>}
 </article>;})}
 </div></section>;
}
