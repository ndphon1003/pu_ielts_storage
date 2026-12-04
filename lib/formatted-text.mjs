// A small opt-in text format. Existing unmarked strings remain plain text.
// Only fixed text styles are parsed; HTML, links and arbitrary CSS are never executed.
export const FORMAT_PREFIX='::rich-v1::\n';
export const isFormatted=value=>typeof value==='string'&&value.startsWith(FORMAT_PREFIX);
export const sourceText=value=>isFormatted(value)?value.slice(FORMAT_PREFIX.length):String(value??'');
export const encodeText=(source,formatted=true)=>formatted&&source.trim()?FORMAT_PREFIX+source:source;
export function parseInline(source,slots=false){
 const pattern=slots?/(\[\d+\]|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*)/g:/(\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*)/g;
 return source.split(pattern).filter(Boolean).map(text=>{
  if(slots&&/^\[\d+\]$/.test(text))return {type:'slot',number:Number(text.slice(1,-1))};
  const mark=text.startsWith('**')&&text.endsWith('**')?'bold':text.startsWith('__')&&text.endsWith('__')?'underline':text.startsWith('*')&&text.endsWith('*')&&text.length>2?'italic':null;
  if(mark&&patternFor(mark).test(text)){const size=mark==='italic'?1:2;return {type:mark,children:parseInline(text.slice(size,-size),slots)};}
  return {type:'text',text};
 });
}
function patternFor(mark){return mark==='bold'?/^\*\*[^*\n]+\*\*$/:mark==='underline'?/^__[^_\n]+__$/:/^\*[^*\n]+\*$/;}
export function parseBlocks(value,{slots=false}={}){
 const formatted=isFormatted(value);
 return sourceText(value).replace(/\r\n?/g,'\n').split('\n').map(line=>{
  let align='left',indent=0,kind='paragraph',number;
  if(formatted){
   let prefix;
   while((prefix=/^:(left|center|right|indent[1-3]): /.exec(line))){
    if(prefix[1].startsWith('indent'))indent=Number(prefix[1].slice(-1));else align=prefix[1];
    line=line.slice(prefix[0].length);
   }
   const heading=/^(#{1,3}) /.exec(line),list=/^(- |\d+\. )/.exec(line);
   if(heading){kind='heading'+heading[1].length;line=line.slice(heading[0].length);}
   else if(list){kind=list[1]==='- '?'bullet':'number';if(kind==='number')number=parseInt(list[1],10);line=line.slice(list[0].length);}
  }
  const children=formatted?parseInline(line,slots):slots?line.split(/(\[\d+\])/g).filter(Boolean).map(text=>/^\[\d+\]$/.test(text)?{type:'slot',number:Number(text.slice(1,-1))}:{type:'text',text}):[{type:'text',text:line}];
  return {kind,align,indent,number,children};
 });
}
export function plainText(value){
 if(!isFormatted(value))return String(value??'');
 const flatten=nodes=>nodes.map(n=>n.type==='slot'?'['+n.number+']':n.type==='text'?n.text:flatten(n.children)).join('');
 return parseBlocks(value,{slots:true}).map(b=>(b.kind==='bullet'?'- ':b.kind==='number'?b.number+'. ':'')+flatten(b.children)).join('\n');
}
export function nextSlot(source,first=1){
 const used=new Set([...String(source??'').matchAll(/\[(\d+)\]/g)].map(m=>Number(m[1])));
 let n=first;while(used.has(n))n++;return n;
}
