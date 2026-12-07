'use client';

// Match choice answers as sets, not positions: IELTS multi-selection is unordered.
const formatOption=(question,id)=>{
 const option=question.options?.find(o=>o.id===id);
 return option?option.label+(option.text?' · '+option.text:''):id;
};
export default function AutomaticAnswerResult({question,answer,result,teacher=false}){
 const key=result.correctAnswers;
 const full=result.score===result.total;
 const state=full?'correct':result.score===0?'incorrect':'partial';
 if(!Array.isArray(key))return <p className={'auto-answer-status '+state}>{full?'✓ Correct':result.score===0?'✗ Incorrect':'Partly correct'} · {result.score} / {result.total}</p>;
 const rows=[];
 if(question.type==='TEXT'){
  rows.push({actual:answer?.text,expected:key[0]?.split('|').map(v=>v.trim()).join(' / '),correct:full});
 }else{
  const selected=answer?.selectedOptionIds??[];
  const wrong=selected.filter(id=>!key.includes(id));
  for(const id of key){
   const correct=selected.includes(id);
   const actual=correct?id:wrong.shift();
   rows.push({actual:actual?formatOption(question,actual):'',expected:formatOption(question,id),correct});
  }
 }
 return <div className="auto-answer-result" aria-label={'Automatic result for question '+question.numbers.join('–')}>
  <p className={'auto-answer-status '+state}>{full?'✓ Correct':result.score===0?'✗ Incorrect':'Partly correct'} · {result.score} / {result.total}</p>
  {question.numbers.length>1&&<p className="auto-answer-hint">Answers are accepted in any order.</p>}
  {rows.map((row,i)=><div className={'auto-answer-row '+(row.correct?'correct':'incorrect')} key={i}>
   <span className="auto-answer-mark" aria-label={row.correct?'Correct':'Incorrect'}>{row.correct?'✓':'✗'}</span>
   <div className="auto-answer-value"><span className="auto-answer-label">{teacher?'Student’s answer':'Your answer'}</span><strong>{row.actual?.trim()?row.actual:'Not answered'}</strong></div>
   <div className="auto-answer-value expected"><span className="auto-answer-label">Correct answer</span><strong>{row.expected}</strong></div>
  </div>)}
 </div>;
}
