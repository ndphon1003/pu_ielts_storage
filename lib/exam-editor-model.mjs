import {SKILLS,content,questionFormat,examSections,examSkills,WRITING_TASK_TYPES,QUESTION_FORMATS,presetOptions} from './exam-model.mjs';
import {plainText} from './formatted-text.mjs';
export const newId=()=>globalThis.crypto?.randomUUID?.()??('id-'+Date.now()+'-'+Math.random().toString(36).slice(2));
const options=()=>['A','B','C'].map(label=>({id:newId(),label,text:''}));
export const newGroup=()=>({_id:newId(),type:'TEXT',formatCode:'SHORT_ANSWER',layout:'LIST',options:[],instructions:'Write NO MORE THAN TWO WORDS for each answer.',content:content(),questions:[{_id:newId(),numbers:[1],type:'TEXT',content:content(),options:[]}]});
export const emptyExam=()=>({_id:newId(),title:'',description:'',status:'DRAFT',createdAt:new Date().toISOString(),cover:'mountains',listening:null,reading:null,writing:null,speaking:null});
export function enableSkill(exam,skill){
 if(exam[skill])return;
 if(skill==='listening')exam.listening={mediaMode:'SHARED',audioUrls:[],parts:[1,2,3,4].map(number=>({_id:newId(),number,audioUrls:[],questionGroups:[newGroup()]}))};
 if(skill==='reading')exam.reading={passages:[1,2,3].map(number=>({_id:newId(),number,title:'',content:content(),questionGroups:[newGroup()]}))};
 if(skill==='writing')exam.writing={task1:{_id:newId(),content:content()},task2:{_id:newId(),content:content()}};
 if(skill==='speaking')exam.speaking={part1:{topics:[{title:'Introduction',questions:[{_id:newId(),content:content()}]}]},part2:{cueCard:{_id:newId(),content:content(),bulletPoints:['Where it is','Why you chose it']},followUpQuestions:[]},part3:{questions:[{_id:newId(),content:content()}]}};
 renumber(exam);
}
// Section numbers are stable; question numbers are recalculated after a change.
const sectionLimits={listening:4,reading:3,writing:2,speaking:3};
export const sectionTitle=(skill,number)=>(skill==='reading'?'Passage ':skill==='writing'?'Task ':'Part ')+number;
function sectionValue(exam,skill,number){
 const data=exam[skill];if(!data)return null;
 if(skill==='reading'||skill==='listening')return data[skill==='reading'?'passages':'parts'].find(s=>s.number===number)??null;
 if(skill==='writing')return data['task'+number]??null;
 if(skill==='speaking'){
  const part=data['part'+number];
  if(number===1)return part?.topics.some(t=>t.questions.length)?part:null;
  if(number===2)return part?.cueCard?part:null;
  return part?.questions.length?part:null;
 }
 return null;
}
export function missingSections(exam,skill){
 if(!exam[skill])return [];
 return Array.from({length:sectionLimits[skill]??0},(_,i)=>i+1).filter(n=>!sectionValue(exam,skill,n));
}
export function removeExamSection(exam,skill,number){
 const original=sectionValue(exam,skill,number);if(!original)return null;
 const snapshot={skill,number,data:structuredClone(original)};
 if(skill==='reading'||skill==='listening'){
  const key=skill==='reading'?'passages':'parts';
  exam[skill][key]=exam[skill][key].filter(s=>s.number!==number);
 }else if(skill==='writing')exam.writing['task'+number]=null;
 else if(skill==='speaking')exam.speaking['part'+number]=number===1?{topics:[]}:number===2?{cueCard:null,followUpQuestions:[]}:{questions:[]};
 renumber(exam);return snapshot;
}
export function addExamSection(exam,skill,number,snapshot=null){
 if(!missingSections(exam,skill).includes(number))return false;
 if(snapshot&&(snapshot.skill!==skill||snapshot.number!==number))return false;
 const blank=emptyExam();if(!snapshot)enableSkill(blank,skill);
 const data=snapshot?structuredClone(snapshot.data):sectionValue(blank,skill,number);
 if(!data)return false;
 if(skill==='reading'||skill==='listening'){
  const key=skill==='reading'?'passages':'parts';
  exam[skill][key].push(data);exam[skill][key].sort((a,b)=>a.number-b.number);
 }else if(skill==='writing')exam.writing['task'+number]=data;
 else if(skill==='speaking')exam.speaking['part'+number]=data;
 renumber(exam);return true;
}
export function renumber(exam){
 for(const sections of [exam.listening?.parts,exam.reading?.passages]){
 let number=1;for(const section of sections??[])for(const group of section.questionGroups){
 const map=new Map();for(const q of group.questions){const count=q.type==='MULTIPLE_CHOICE'?q.requiredSelections||2:1;map.set(q.numbers[0],number);q.numbers=Array.from({length:count},()=>number++);}
 if(group.template)group.template=group.template.replace(/\[(\d+)\]/g,(token,old)=>map.has(Number(old))?'['+map.get(Number(old))+']':token);
 }}
}
export const templateDriven=g=>['INLINE','TABLE','FLOW_CHART'].includes(g.layout??'')&&(g.type==='TEXT'||!!questionFormat(g)?.sharedOptions);
export function firstQuestionNumber(exam,group){
 for(const sections of [exam.listening?.parts,exam.reading?.passages]){let n=1;for(const section of sections??[])for(const g of section.questionGroups){if(g._id===group._id)return n;for(const q of g.questions)n+=q.type==='MULTIPLE_CHOICE'?q.requiredSelections||2:1;}}return 1;
}
export function syncTemplateQuestions(exam,group,allowRemoval=false){
 if(!templateDriven(group))return 'invalid';
 const numbers=[...(group.template??'').matchAll(/\[(\d+)\]/g)].map(m=>Number(m[1])).sort((a,b)=>a-b),first=firstQuestionNumber(exam,group);
 if(!numbers.length||numbers.length>100||numbers.some((n,i)=>n!==first+i))return 'invalid';
 const existing=new Map(group.questions.map(q=>[q.numbers[0],q])),removed=group.questions.filter(q=>!numbers.includes(q.numbers[0]));
 if(removed.length&&!allowRemoval)return 'pending';
 if(removed.some(q=>q.content.text.trim()||q.content.imageUrls.length||q.content.audioUrls.length||q.options.length))return 'protected';
 if(numbers.length===group.questions.length&&numbers.every((n,i)=>group.questions[i].numbers[0]===n))return 'synced';
 group.questions=numbers.map(n=>existing.get(n)??{_id:newId(),numbers:[n],type:group.type,content:content(),options:[]});renumber(exam);return 'synced';
}
export function syncPositions(g){g.labelPositions=g.questions.map((q,i)=>g.labelPositions?.find(p=>p.questionId===q._id)??{questionId:q._id,x:50,y:Math.min(90,10+i*15)});}
export function setLayout(g,layout){if(g.layout==='INLINE'&&layout!=='INLINE')g.template=plainText(g.template);g.layout=g.type==='MULTIPLE_CHOICE'?'LIST':layout;if(g.layout==='DIAGRAM')syncPositions(g);else if(g.layout!=='LIST')g.template||=g.questions.map(q=>(q.content.text||'Answer')+' '+(layout==='TABLE'?'| ':'')+'['+q.numbers[0]+']').join('\n');}
export function setFormat(exam,g,code,skill){
 const f=QUESTION_FORMATS.find(f=>f.code===code&&f.skills.includes(skill));if(!f)return;
 g.type=f.type;g.formatCode=code;delete g.formatVersion;g.options=f.preset?presetOptions(g):f.sharedOptions?options():[];
 g.wordLimit=f.type==='TEXT'?2:undefined;g.instructions=f.preset?'Choose '+f.preset.join(', ')+'.':f.type==='TEXT'?'Write NO MORE THAN 2 WORDS for each answer.':f.type==='MULTIPLE_CHOICE'?'Choose TWO answers.':'Choose ONE answer for each question.';
 for(const q of g.questions){q.type=f.type;q.options=f.type==='TEXT'||f.sharedOptions||f.preset?[]:options();q.requiredSelections=f.type==='MULTIPLE_CHOICE'?2:undefined;}
 renumber(exam);setLayout(g,f.layout??'LIST');
}
export function addQuestion(exam,g){
 const q={_id:newId(),numbers:[Math.max(0,...g.questions.flatMap(q=>q.numbers))+1],content:content(),type:g.type,options:[]};
 if(g.type!=='TEXT'&&!questionFormat(g)?.sharedOptions&&!questionFormat(g)?.preset){q.options=options();if(g.type==='MULTIPLE_CHOICE')q.requiredSelections=2;}
 g.questions.push(q);renumber(exam);if(g.layout==='DIAGRAM')syncPositions(g);else if(g.layout&&g.layout!=='LIST')g.template=((g.template||'')+'\n['+q.numbers[0]+']').trim();
}
export function removeQuestion(exam,g,q){g.template=(g.template??'').replace(/\[(\d+)\]/g,(token,n)=>q.numbers.includes(Number(n))?'____':token);g.labelPositions=g.labelPositions?.filter(p=>p.questionId!==q._id);g.questions=g.questions.filter(v=>v._id!==q._id);renumber(exam);}
export function examValidationError(exam){
 if(!exam.title.trim())return 'Give your exam a title first.';
 const sections=examSections(exam);if(!examSkills(exam).length)return 'Select at least one skill.';
 for(const task of ['task1','task2']){const type=exam.writing?.[task]?.taskType;if(type&&!WRITING_TASK_TYPES[task].some(item=>item[0]===type))return 'Choose a valid writing type for '+task+'.';}
 for(const skill of examSkills(exam))if(!sections.some(s=>s.skill===skill&&s.questions.length))return 'Add at least one question or task for '+skill+'.';
 for(const s of sections){
  for(const g of s.groups){
   const f=questionFormat(g);if(!f||!f.skills.includes(s.skill)||f.type!==g.type)return 'Choose a compatible question format.';
   if(g.wordLimit!=null&&(!Number.isInteger(g.wordLimit)||g.wordLimit<1||g.wordLimit>100))return 'Word limits must be between 1 and 100.';
   if(g.options?.length&&new Set(g.options.map(o=>o.id)).size!==g.options.length)return 'Shared choice IDs must be distinct.';
   if(g.layout&&g.layout!=='LIST'){
    if(g.type==='MULTIPLE_CHOICE')return 'Use the question list layout for multiple-answer questions.';
    if(g.layout==='DIAGRAM'){
      const p=g.labelPositions??[];if(!g.content.imageUrls.length)return 'Upload an image for the diagram layout.';
      if(p.length!==g.questions.length||new Set(p.map(p=>p.questionId)).size!==p.length||p.some(p=>!g.questions.some(q=>q._id===p.questionId)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>100||p.y<0||p.y>100))return 'Position each diagram answer once, using percentages from 0 to 100.';
    }else{const slots=[...(g.template??'').matchAll(/\[(\d+)\]/g)].map(m=>Number(m[1]));if(slots.length!==g.questions.length||new Set(slots).size!==slots.length||g.questions.some(q=>!slots.includes(q.numbers[0])))return 'Include each question number exactly once in the layout, for example [1].';}
   }
  }
  if(!s.questions.length)return 'Add a question to '+s.skill+' '+s.title+', or remove the empty section.';
  if(s.skill==='reading'&&!s.content.text.trim()&&!s.content.imageUrls.length)return 'Add text or an image for '+s.title+'.';
  for(const q of s.questions){const g=s.groups.find(g=>g.questions.some(v=>v._id===q._id));
   if(!q.content.text.trim()&&!g?.template?.trim()&&!q.content.imageUrls.length&&!g?.content.imageUrls.length&&!s.content.imageUrls.length)return 'Add a prompt or image for '+s.skill+' '+s.title+', question '+q.numbers.join('–')+'.';
   if(q.type==='SINGLE_CHOICE'||q.type==='MULTIPLE_CHOICE'){
    if(q.options.length<2||q.options.some(o=>!o.text.trim()&&!['TRUE','FALSE','NOT GIVEN','YES','NO'].includes(o.label)))return 'Add at least two complete answer options for each choice question.';
    if(q.type==='MULTIPLE_CHOICE'&&(!Number.isInteger(q.requiredSelections)||(q.requiredSelections??0)<2||(q.requiredSelections??0)>q.options.length))return 'Check the number of selections for your multiple-choice question.';
   }
  }
 }return null;
}
