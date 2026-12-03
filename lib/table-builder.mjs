import {content} from './exam-model.mjs';
import {newId,firstQuestionNumber,renumber,templateDriven} from './exam-editor-model.mjs';

// The existing wire format remains authoritative. No schema changes.
export const tableRows = template => {
  const rows=String(template??'').split('\n').map(row=>row.split('|').map((cell,i,all)=>{if(i>0&&cell.startsWith(' '))cell=cell.slice(1);if(i<all.length-1&&cell.endsWith(' '))cell=cell.slice(0,-1);return cell;}));
  const width=Math.max(1,...rows.map(row=>row.length));
  return rows.map(row=>Array.from({length:width},(_,i)=>row[i]??''));
};
export const slotNumbers = text => [...String(text??'').matchAll(/\[(\d+)\]/g)].map(m=>Number(m[1]));
export const tableTemplate = rows => rows.map(row=>row.join(' | ')).join('\n');
export const isVisualTable = group => group.layout==='TABLE'&&templateDriven(group);
export function tableIssue(group){
  const slots=slotNumbers(group.template), numbers=group.questions.map(q=>q.numbers[0]);
  if(slots.length!==numbers.length||new Set(slots).size!==slots.length||slots.some(n=>!numbers.includes(n)))return 'The existing template has missing or duplicate answer slots. Correct it in Advanced template before editing the grid.';
  return '';
}
export function applyTableRows(exam,group,rows,{add=false,remove=false}={}){
  if(!isVisualTable(group))throw new Error('This question group does not support table gaps.');
  if(!rows.length||!rows[0]?.length||rows.some(row=>row.length!==rows[0].length||row.some(cell=>typeof cell!=='string'||/[|\r\n]/.test(cell))))throw new Error('Use a rectangular table with single-line cells.');
  if(tableIssue(group))throw new Error(tableIssue(group));
  const template=tableTemplate(rows),slots=slotNumbers(template),existing=new Map(group.questions.map(q=>[q.numbers[0],q]));
  if(!slots.length||slots.length>100||new Set(slots).size!==slots.length)throw new Error('Keep 1–100 unique answer slots.');
  if(!remove&&[...existing.keys()].some(n=>!slots.includes(n)))throw new Error('Use Remove answer, row or column to delete an answer slot.');
  if(!add&&slots.some(n=>!existing.has(n)))throw new Error('Use Add answer to insert a new answer slot.');
  const next=slots.map(n=>existing.get(n)??{_id:newId(),numbers:[n],type:group.type,content:content(),options:[]});
  group.questions=next;group.template=template;
  renumber(exam);
  return group;
}
export function nextTableSlot(exam,group){return Math.max(firstQuestionNumber(exam,group)-1,...group.questions.map(q=>q.numbers[0]))+1;}
