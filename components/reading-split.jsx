'use client';
import {useRef} from 'react';

export default function ReadingSplitHandle({value,onChange,containerRef}){
 const drag=useRef(null);
 const clamp=n=>Math.min(70,Math.max(30,n));
 function start(e){
   if(e.button!==0||!e.isPrimary)return;
   const container=containerRef.current;
   if(!container)return;
   e.preventDefault();e.currentTarget.focus({preventScroll:true});
   e.currentTarget.setPointerCapture(e.pointerId);
   drag.current={pointerId:e.pointerId,x:e.clientX,value,width:Math.max(1,container.getBoundingClientRect().width-e.currentTarget.getBoundingClientRect().width)};
 }
 function move(e){
   const d=drag.current;
   if(!d||d.pointerId!==e.pointerId)return;
   onChange(clamp(d.value+(e.clientX-d.x)/d.width*100));
 }
 function end(e){
   if(drag.current?.pointerId!==e.pointerId)return;
   drag.current=null;
 }
 function key(e){
   let next=value;
   if(e.key==='ArrowLeft')next-=5;
   else if(e.key==='ArrowRight')next+=5;
   else if(e.key==='Home')next=30;
   else if(e.key==='End')next=70;
   else if(e.key==='Enter')next=50;
   else return;
   e.preventDefault();onChange(clamp(next));
 }
 return <div className="reading-divider" role="separator" tabIndex={0} aria-label="Resize reading passage and questions" aria-orientation="vertical" aria-valuemin={30} aria-valuemax={70} aria-valuenow={Math.round(value)} aria-valuetext={Math.round(value)+'% passage width'} title="Drag to resize · Double-click to reset · Arrow keys to adjust" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onDoubleClick={()=>onChange(50)} onKeyDown={key}><span className="reading-divider-track" aria-hidden="true"/><span className="reading-divider-grip" aria-hidden="true"><i/><i/><i/></span></div>;
}
