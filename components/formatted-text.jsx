'use client';
import {Fragment} from 'react';
import {parseBlocks,isFormatted} from '../lib/formatted-text.mjs';

function Inline({nodes,renderSlot}){
 return nodes.map((node,i)=>{
  if(node.type==='text')return <Fragment key={i}>{node.text}</Fragment>;
  if(node.type==='slot')return <Fragment key={i}>{renderSlot?renderSlot(node.number):<span className="format-slot">[{node.number}]</span>}</Fragment>;
  const Tag=node.type==='bold'?'strong':node.type==='italic'?'em':'u';
  return <Tag key={i}><Inline nodes={node.children} renderSlot={renderSlot}/></Tag>;
 });
}
export default function FormattedText({value,slots=false,renderSlot,className=''}){
 if(!value)return null;
 if(!slots&&!isFormatted(value))return <p className={'passage-text '+className}>{value}</p>;
 const blocks=parseBlocks(value,{slots});
 return <div className={'formatted-text '+className}>{blocks.map((block,i)=>{
  const style={textAlign:block.align,paddingInlineStart:block.indent*16};
  const Tag=block.kind==='heading1'?'h3':block.kind==='heading2'?'h4':block.kind==='heading3'?'h5':'div';
  const list=block.kind==='bullet'||block.kind==='number';
  return <Tag key={i} className={'format-line'+(list?' format-list':'')} style={style}>
   {list&&<span className="format-list-marker" aria-hidden="true">{block.kind==='bullet'?'•':block.number+'.'}</span>}
   <span className="format-line-copy"><Inline nodes={block.children} renderSlot={renderSlot}/>{!block.children.length&&<br/>}</span>
  </Tag>;
 })}</div>;
}
