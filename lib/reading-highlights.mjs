// Half-open offsets over the static text of a single question group or passage.
export function normalizeRanges(ranges, length=Number.MAX_SAFE_INTEGER){
 const sorted=(Array.isArray(ranges)?ranges:[]).filter(r=>Array.isArray(r)&&r.length===2&&Number.isSafeInteger(r[0])&&Number.isSafeInteger(r[1])&&r[0]>=0&&r[1]>r[0]&&r[1]<=length).map(r=>[...r]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const merged=[];
 for(const [start,end] of sorted){
  const last=merged.at(-1);
  if(last&&start<=last[1])last[1]=Math.max(last[1],end);
  else merged.push([start,end]);
 }
 return merged;
}
export function subtractRanges(ranges,removed){
 let remaining=normalizeRanges(ranges);
 for(const [a,b] of normalizeRanges(removed)){
  remaining=remaining.flatMap(([start,end])=>{
   if(end<=a||start>=b)return [[start,end]];
   return [...(start<a?[[start,a]]:[]),...(end>b?[[b,end]]:[])];
  });
 }
 return remaining;
}
export function textFingerprint(text){
 let hash=2166136261;
 for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
 return text.length+':'+(hash>>>0).toString(16);
}
export function updateBlock(records,id,signature,length,selection,mode){
 const previous=records[id]?.signature===signature?normalizeRanges(records[id].ranges,length):[];
 const selected=normalizeRanges(selection,length);
 const ranges=mode==='highlight'?normalizeRanges([...previous,...selected],length):subtractRanges(previous,selected);
 const next={...records};
 if(ranges.length)next[id]={signature,ranges};else delete next[id];
 return next;
}
