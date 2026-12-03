'use client';
import {useState} from 'react';
import Icon from './ui-icon';
import {tableRows,slotNumbers,tableIssue,applyTableRows,nextTableSlot} from '../lib/table-builder.mjs';

export default function TableBuilder({exam,group,edit,setError}){
 const [message,setMessage]=useState('');
 const rows=tableRows(group.template),cols=rows[0].length,issue=tableIssue(group);
 function commit(next,flags){
   try{edit(()=>applyTableRows(exam,group,next,flags));setMessage('');setError('');}
   catch(error){setMessage(error.message);}
 }
 function change(r,c,value){const next=rows.map(row=>row.slice());next[r][c]=value;commit(next);}
 function addAnswer(r,c){
   const next=rows.map(row=>row.slice());
   next[r][c]+=(next[r][c]?' ':'')+'['+nextTableSlot(exam,group)+']';
   commit(next,{add:true});
 }
 function removeAnswer(r,c,n){
   if(!window.confirm('Remove answer '+n+' and its question content?'))return;
   const next=rows.map(row=>row.slice());next[r][c]=next[r][c].replace('['+n+']','').trim();
   commit(next,{remove:true});
 }
 function removeRow(r){
   if(!window.confirm('Delete this row and all its text and answer slots?'))return;
   commit(rows.filter((_,i)=>i!==r),{remove:true});
 }
 function removeColumn(c){
   if(!window.confirm('Delete this column and all its text and answer slots?'))return;
   commit(rows.map(row=>row.filter((_,i)=>i!==c)),{remove:true});
 }
 return <section className="structured-builder" aria-label="Table builder">
   <div className="structured-heading"><div><span className="eyebrow">VISUAL QUESTION BUILDER</span><h3>Table completion</h3><p>Edit cells directly. Insert an answer slot wherever a learner should fill in a gap.</p></div><span className="builder-count">{rows.length} rows · {cols} columns</span></div>
   {issue?<p role="alert" className="field-error">{issue}</p>:<>
   <div className="builder-toolbar"><button type="button" className="btn btn-secondary btn-small" disabled={rows.length>=100} onClick={()=>commit([...rows,Array(cols).fill('')])}><Icon name="plus"/>Add row</button><button type="button" className="btn btn-secondary btn-small" disabled={cols>=20} onClick={()=>commit(rows.map(row=>[...row,'']))}><Icon name="plus"/>Add column</button></div>
   <div className="builder-scroll"><table className="builder-table"><thead><tr><th scope="col">Row</th>{rows[0].map((_,c)=><th scope="col" key={c}><div className="builder-column"><span>Column {c+1}</span><button type="button" className="icon-button danger-icon" aria-label={'Delete column '+(c+1)} title={'Delete column '+(c+1)} disabled={cols===1} onClick={()=>removeColumn(c)}><Icon name="trash"/></button></div></th>)}</tr></thead>
   <tbody>{rows.map((row,r)=><tr key={r}><th scope="row"><div className="builder-row-label"><span>{r+1}</span><button type="button" className="icon-button danger-icon" aria-label={'Delete row '+(r+1)} title={'Delete row '+(r+1)} disabled={rows.length===1} onClick={()=>removeRow(r)}><Icon name="trash"/></button></div></th>{row.map((cell,c)=><td key={c}><input aria-label={'Row '+(r+1)+', column '+(c+1)} value={cell} placeholder={r===0?'Heading or text':'Cell text'} onChange={e=>change(r,c,e.target.value)}/><div className="builder-cell-actions">{slotNumbers(cell).map(n=><button type="button" key={n} className="answer-chip" aria-label={'Remove answer '+n} title={'Remove answer '+n} onClick={()=>removeAnswer(r,c,n)}>Gap {n}<Icon name="close"/></button>)}<button type="button" className="text-button" disabled={group.questions.length>=100} onClick={()=>addAnswer(r,c)} aria-label={'Add answer to row '+(r+1)+', column '+(c+1)}><Icon name="plus"/>Answer</button></div></td>)}</tr>)}</tbody></table></div>
   <p className="builder-hint">Answer numbers update automatically in reading order. Use the numbered chips to remove gaps, not the bracket text.</p>
   </>}
   <p className="builder-count" role="status">{group.questions.length} answer slots created.</p>
   {message&&<p className="field-error" role="alert">{message}</p>}
 </section>;
}
