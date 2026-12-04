'use client';

import {useEffect,useRef,useState} from 'react';
import {normalizeRanges,textFingerprint,updateBlock} from '../lib/reading-highlights.mjs';

const NAME='ielts-learner-highlight';
const excluded='input,textarea,select,option,button,[contenteditable]:not([contenteditable="false"]),[aria-hidden="true"],small,.completion-word-warnings,.question-number,.field-error, audio,video';
const editing='input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]';
const inToolbar=target=>target instanceof Element&&!!target.closest('.highlight-toolbar');
const isEditing=target=>target instanceof Element&&!!target.closest(editing);
const supported=()=>typeof window!=='undefined'&&!!window.CSS?.highlights&&typeof window.Highlight==='function';
function blocks(container){
 if(!container)return [];
 return [...container.querySelectorAll('[data-highlight-block]')].map(element=>{
  const nodes=[],walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
  let node,offset=0,text='';
  while((node=walker.nextNode())){
   if(!node.nodeValue||node.parentElement?.closest(excluded))continue;
   const end=offset+node.nodeValue.length;
   nodes.push({node,start:offset,end});offset=end;text+=node.nodeValue;
  }
  return {id:element.dataset.highlightBlock,nodes,length:offset,signature:textFingerprint(text)};
 });
}
function snapshot(container){
 const selection=window.getSelection();
 if(!container||!selection||selection.isCollapsed||!selection.rangeCount)return [];
 const range=selection.getRangeAt(0);
 if(!container.contains(range.startContainer)||!container.contains(range.endContainer))return [];
 const result=[];
 for(const block of blocks(container)){
  const selected=[];
  for(const {node,start,end} of block.nodes){
   if(!range.intersectsNode(node))continue;
   const a=range.startContainer===node?range.startOffset:0;
   const b=range.endContainer===node?range.endOffset:end-start;
   if(b>a)selected.push([start+a,start+b]);
  }
  const ranges=normalizeRanges(selected,block.length);
  if(ranges.length)result.push({id:block.id,signature:block.signature,length:block.length,ranges});
 }
 return result;
}
function draw(container,records){
 if(!supported())return;
 const highlight=new window.Highlight();
 for(const block of blocks(container)){
  const entry=records[block.id];
  if(entry?.signature!==block.signature)continue;
  for(const [start,end] of normalizeRanges(entry.ranges,block.length)){
   for(const part of block.nodes){
    const a=Math.max(start,part.start),b=Math.min(end,part.end);
    if(a>=b)continue;
    const range=document.createRange();
    range.setStart(part.node,a-part.start);range.setEnd(part.node,b-part.start);
    highlight.add(range);
   }
  }
 }
 window.CSS.highlights.set(NAME,highlight);
}
function load(key){
 try{
  const raw=JSON.parse(localStorage.getItem(key)??'{}');
  return raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 }catch{return {};}
}

export function useReadingHighlights({containerRef,sessionId,sectionId,enabled,blocked=false,preview=false}){
 const [mode,setMode]=useState('normal'),[available,setAvailable]=useState(false);
 const controller=useRef(null);
 useEffect(()=>{
  setMode('normal');
  setAvailable(supported());
  if(!enabled||!sectionId||!supported())return;
  const root=containerRef.current;
  if(!root)return;
  const key='ielts-highlights:v1:'+(preview?'preview:':'session:')+sessionId+':'+sectionId;
  let records=preview?{}:load(key),currentMode='normal',savedSelection=[],frame=0;
  const persist=()=>{if(!preview)try{if(Object.keys(records).length)localStorage.setItem(key,JSON.stringify(records));else localStorage.removeItem(key);}catch{};};
  const clearSelection=()=>{if(snapshot(root).length)window.getSelection()?.removeAllRanges();savedSelection=[];};
  const apply=(selection)=>{
   if(!selection.length||currentMode==='normal')return;
   for(const entry of selection)records=updateBlock(records,entry.id,entry.signature,entry.length,entry.ranges,currentMode);
   persist();draw(root,records);clearSelection();
  };
  const action=(kind,selection=snapshot(root))=>{
   if(blocked)return;
   if(kind==='clear'){records={};persist();draw(root,records);clearSelection();return;}
   const next=kind==='highlight'?(currentMode==='highlight'?'normal':'highlight'):kind==='remove'?'remove':'normal';
   currentMode=next;setMode(next);
   if(next!=='normal')apply(selection);else clearSelection();
  };
  controller.current={
   remember(){savedSelection=snapshot(root);},
   run(kind){const selection=snapshot(root);action(kind,selection.length?selection:savedSelection);savedSelection=[];}
  };
  const keydown=event=>{
   if(blocked||event.defaultPrevented||event.repeat||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||isEditing(event.target)||event.target?.closest?.('[role="dialog"]'))return;
   const kind={h:'highlight',r:'remove',c:'clear',d:'normal'}[event.key.toLowerCase()];
   if(!kind)return;
   event.preventDefault();action(kind);
  };
  const finish=event=>{
   if(blocked||currentMode==='normal'||inToolbar(event.target)||isEditing(event.target)||!root.contains(event.target))return;
   apply(snapshot(root));
  };
  const keyup=event=>{if(event.key==='Shift'||(event.shiftKey&&event.key.startsWith('Arrow')))finish(event);};
  document.addEventListener('keydown',keydown);
  document.addEventListener('pointerup',finish);
  document.addEventListener('keyup',keyup);
  const observer=new MutationObserver(()=>{
   cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>draw(root,records));
  });
  observer.observe(root,{subtree:true,childList:true,characterData:true});
  draw(root,records);
  return ()=>{
   controller.current=null;observer.disconnect();cancelAnimationFrame(frame);
   document.removeEventListener('keydown',keydown);document.removeEventListener('pointerup',finish);document.removeEventListener('keyup',keyup);
   window.CSS.highlights.delete(NAME);
  };
 },[containerRef,sessionId,sectionId,enabled,blocked,preview]);
 return {mode,available,remember:()=>controller.current?.remember(),action:kind=>controller.current?.run(kind)};
}

export function HighlightToolbar({tools}){
 const button=(kind,label,key,pressed)=>(
  <button type="button" aria-label={label+' ('+key+')'} aria-keyshortcuts={key} aria-pressed={pressed} disabled={!tools.available}
   onPointerDown={tools.remember} onMouseDown={e=>e.preventDefault()} onClick={()=>tools.action(kind)}>
   <span>{label}</span><kbd>{key}</kbd>
  </button>
 );
 return <div className="highlight-toolbar" role="group" aria-label="Text highlighting">
  {button('highlight','Highlight','H',tools.mode==='highlight')}
  {button('remove','Remove highlight','R',tools.mode==='remove')}
  {button('clear','Clear all','C',undefined)}
  {button('normal','Normal','D',tools.mode==='normal')}
  <span className="highlight-mode" aria-live="polite">{!tools.available?'Highlighting is unavailable in this browser.':tools.mode==='highlight'?'Select text to highlight':tools.mode==='remove'?'Select text to remove highlight':'Normal selection'}</span>
 </div>;
}
