'use client';
import {useId,useRef,useState} from 'react';
import FormattedText from './formatted-text';
import {encodeText,isFormatted,sourceText,nextSlot} from '../lib/formatted-text.mjs';

export default function FormattedEditor({label,value,onChange,onBlur,rows=6,firstSlot,allowSlots=false}){
 const id=useId(),ref=useRef(null),history=useRef({undo:[],redo:[]});
 const [,setRevision]=useState(0);
 const source=sourceText(value),formatted=isFormatted(value);
 const apply=(text,rich=formatted,selection)=>{
  history.current.undo.push({value:value??'',selection:[ref.current?.selectionStart??0,ref.current?.selectionEnd??0]});
  if(history.current.undo.length>100)history.current.undo.shift();
  history.current.redo=[];setRevision(n=>n+1);onChange(encodeText(text,rich));
  if(selection)requestAnimationFrame(()=>{ref.current?.focus();ref.current?.setSelectionRange(...selection);});
 };
 const restore=direction=>{
  const h=history.current,other=direction==='undo'?'redo':'undo',entry=h[direction].pop();
  if(!entry)return;
  h[other].push({value:value??'',selection:[ref.current?.selectionStart??0,ref.current?.selectionEnd??0]});
  onChange(entry.value);setRevision(n=>n+1);
  requestAnimationFrame(()=>{ref.current?.focus();ref.current?.setSelectionRange(...entry.selection);});
 };
 const selection=()=>[ref.current?.selectionStart??0,ref.current?.selectionEnd??0];
 const wrap=(mark)=>{
  let [a,b]=selection();
  if(a===b){const left=source.slice(0,a).match(/[^\s\n]*$/)?.[0]??'',right=source.slice(b).match(/^[^\s\n]*/)?.[0]??'';a-=left.length;b+=right.length;}
  const text=source.slice(a,b);
  if(text.includes('\n')){const changed=text.split('\n').map(line=>line?mark+line+mark:line).join('\n');apply(source.slice(0,a)+changed+source.slice(b),true,[a,a+changed.length]);return;}
  if(text.startsWith(mark)&&text.endsWith(mark)&&text.length>=mark.length*2){const inner=text.slice(mark.length,-mark.length);apply(source.slice(0,a)+inner+source.slice(b),true,[a,a+inner.length]);return;}
  if(source.slice(a-mark.length,a)===mark&&source.slice(b,b+mark.length)===mark){apply(source.slice(0,a-mark.length)+text+source.slice(b+mark.length),true,[a-mark.length,b-mark.length]);return;}
  apply(source.slice(0,a)+mark+text+mark+source.slice(b),true,[a+mark.length,b+mark.length]);
 };
 const lines=(type,setting)=>{
  const [a,b]=selection(),start=a===0?0:source.lastIndexOf('\n',a-1)+1,stop=source.indexOf('\n',b>a&&source[b-1]==='\n'?b-1:b),end=stop<0?source.length:stop;
  const changed=source.slice(start,end).split('\n').map((line,i)=>{
   let prefixes=[],m;
   while((m=/^:(left|center|right|indent[1-3]): /.exec(line))){prefixes.push(m[1]);line=line.slice(m[0].length);}
   if(type==='align'){prefixes=prefixes.filter(p=>!['left','center','right'].includes(p));if(setting!=='left')prefixes.unshift(setting);}
   if(type==='indent'){const prior=Number(prefixes.find(p=>p.startsWith('indent'))?.slice(-1)??0);prefixes=prefixes.filter(p=>!p.startsWith('indent'));const next=Math.max(0,Math.min(3,prior+setting));if(next)prefixes.push('indent'+next);}
   if(type==='block'){line=line.replace(/^(#{1,3} |-\s|\d+\.\s)/,'');line=(setting==='number'?(i+1)+'. ':setting||'')+line;}
   return prefixes.map(p=>':'+p+': ').join('')+line;
  }).join('\n');
  apply(source.slice(0,start)+changed+source.slice(end),true,[start,start+changed.length]);
 };
 const insert=()=>{const [a,b]=selection(),remaining=source.slice(0,a)+source.slice(b),slot='['+nextSlot(remaining,firstSlot)+']';apply(source.slice(0,a)+slot+source.slice(b),formatted,[a+slot.length,a+slot.length]);};
 const button=(name,caption,action,disabled=false)=><button type="button" aria-label={name} title={name} disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={action}>{caption}</button>;
 return <div className="format-editor editor-field" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))onBlur?.();}}>
  <label htmlFor={id}>{label}</label>
  <div className="format-toolbar" role="group" aria-label={label+' formatting'}>
   {button('Paragraph','Normal',()=>lines('block',''))}{button('Heading 1','H1',()=>lines('block','# '))}{button('Heading 2','H2',()=>lines('block','## '))}{button('Heading 3','H3',()=>lines('block','### '))}
   {button('Bold',<strong>B</strong>,()=>wrap('**'))}{button('Italic',<em>I</em>,()=>wrap('*'))}{button('Underline',<u>U</u>,()=>wrap('__'))}
   {button('Bullet list','• List',()=>lines('block','- '))}{button('Numbered list','1. List',()=>lines('block','number'))}
   {button('Align left','Left',()=>lines('align','left'))}{button('Align center','Center',()=>lines('align','center'))}{button('Align right','Right',()=>lines('align','right'))}
   {button('Decrease indent','− Indent',()=>lines('indent',-1))}{button('Increase indent','+ Indent',()=>lines('indent',1))}
   {button('Undo','↶',()=>restore('undo'),!history.current.undo.length)}{button('Redo','↷',()=>restore('redo'),!history.current.redo.length)}
   {allowSlots&&button('Insert answer slot','+ Answer slot',insert)}
  </div>
  <textarea id={id} ref={ref} rows={rows} value={source} onChange={e=>apply(e.target.value)} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();restore(e.shiftKey?'redo':'undo');}}}/>
  <small>Select text or place the cursor on a line, then use the toolbar. The preview below shows the final formatting. Paste as plain text.</small>
  <div className="format-preview" role="region" aria-label={label+' live preview'}>
   <span className="eyebrow">LIVE PREVIEW</span>
   {source.trim()?<FormattedText value={value} slots={allowSlots}/>:<p className="format-empty">Your formatted text will appear here.</p>}
  </div>
 </div>;
}
