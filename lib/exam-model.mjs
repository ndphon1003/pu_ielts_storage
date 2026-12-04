// Framework-independent port of the existing IELTS model helpers.
export const SKILLS=['listening','reading','writing','speaking'];
export const content=(text='',imageUrls=[],audioUrls=[])=>({text,imageUrls,audioUrls});
export const emptyAnswers=()=>({listening:{},reading:{},writing:{},speaking:{}});
export const emptyGrading=()=>({skillScores:{},questionFeedback:{},overallFeedback:'',releasedAt:null,gradedAt:null});
export const examSkills=exam=>SKILLS.filter(s=>!!exam[s]);
export const hasAnswer=a=>!!(a?.text?.trim()||a?.audioUrl||a?.selectedOptionIds?.length);
export function bandScore(a){const scores=Object.values(a.grading?.skillScores??{}).filter(n=>typeof n==='number');return scores.length?scores.reduce((s,n)=>s+n,0)/scores.length:null;}
const both=['reading','listening'];
export const QUESTION_FORMATS=[
 {code:'SHORT_ANSWER',label:'Short answer',type:'TEXT',skills:both},
 {code:'SINGLE_CHOICE',label:'Multiple choice — one answer',type:'SINGLE_CHOICE',skills:both},
 {code:'MULTIPLE_CHOICE',label:'Multiple choice — several answers',type:'MULTIPLE_CHOICE',skills:both},
 {code:'TRUE_FALSE_NOT_GIVEN',label:'True / False / Not Given',type:'SINGLE_CHOICE',skills:['reading'],preset:['TRUE','FALSE','NOT GIVEN']},
 {code:'YES_NO_NOT_GIVEN',label:'Yes / No / Not Given',type:'SINGLE_CHOICE',skills:['reading'],preset:['YES','NO','NOT GIVEN']},
 {code:'MATCHING',label:'Matching',type:'SINGLE_CHOICE',skills:both,sharedOptions:true},
 ...[['HEADINGS','headings'],['INFORMATION','information'],['FEATURES','features'],['SENTENCE_ENDINGS','sentence endings']].map(([code,label])=>({code:'MATCHING_'+code,label:'Matching '+label,type:'SINGLE_CHOICE',skills:['reading'],sharedOptions:true})),
 ...['FORM','NOTE','TABLE','FLOW_CHART','SUMMARY'].flatMap(kind=>{
   const label=kind.toLowerCase().replace('_','-');const skills=kind==='FORM'?['listening']:both;
   const layout=kind==='TABLE'?'TABLE':kind==='FLOW_CHART'?'FLOW_CHART':'INLINE';
   return [{code:kind+'_COMPLETION',label:label[0].toUpperCase()+label.slice(1)+' completion — words',type:'TEXT',skills,layout},{code:kind+'_COMPLETION_OPTIONS',label:label[0].toUpperCase()+label.slice(1)+' completion — options',type:'SINGLE_CHOICE',skills,sharedOptions:true,layout}];
 }),
 {code:'SENTENCE_COMPLETION',label:'Sentence completion',type:'TEXT',skills:both,layout:'INLINE'},
 ...['MAP','PLAN','DIAGRAM'].flatMap(kind=>{
   const skills=kind==='DIAGRAM'?both:['listening'];const label=kind[0]+kind.slice(1).toLowerCase();
   return [{code:kind==='DIAGRAM'?'DIAGRAM_LABELING':kind+'_LABELING_TEXT',label:label+' labelling — words',type:'TEXT',skills},{code:kind==='DIAGRAM'?'DIAGRAM_LABELING_OPTIONS':kind+'_LABELING',label:label+' labelling — options',type:'SINGLE_CHOICE',skills,sharedOptions:true}];
 })
];
export const questionFormat=g=>QUESTION_FORMATS.find(f=>f.code===(g.formatCode??(g.type==='TEXT'?'SHORT_ANSWER':g.type)));
export const presetOptions=g=>(questionFormat(g)?.preset??[]).map(label=>({id:label.toLowerCase().replaceAll(' ','_'),label,text:''}));
export const effectiveQuestions=g=>g.questions.map(q=>({...q,type:g.type,wordLimit:g.wordLimit,options:q.options?.length?q.options:g.options?.length?g.options:presetOptions(g)}));
export function examSections(exam){
 const sections=[];
 for(const part of exam.listening?.parts??[])sections.push({id:part._id,skill:'listening',title:'Part '+part.number,subtitle:'Listen carefully and answer the questions below.',content:content('',[],(exam.listening.mediaMode??(exam.listening.audioUrls?.length?'SHARED':'PER_PART'))==='SHARED'?exam.listening.audioUrls:part.audioUrls),groups:part.questionGroups,questions:part.questionGroups.flatMap(effectiveQuestions)});
 for(const p of exam.reading?.passages??[])sections.push({id:p._id,skill:'reading',title:'Passage '+p.number,subtitle:p.title,content:p.content,groups:p.questionGroups,questions:p.questionGroups.flatMap(effectiveQuestions)});
 for(const [i,task] of [exam.writing?.task1,exam.writing?.task2].entries())if(task)sections.push({id:task._id,skill:'writing',title:'Task '+(i+1),subtitle:'Write at least '+(i?250:150)+' words. Spend about '+(i?40:20)+' minutes on this task.',content:task.content,minWords:i?250:150,groups:[],questions:[{...task,numbers:[i+1],type:'ESSAY',options:[]}]});
 if(exam.speaking){
 const audio=prompts=>prompts.map((p,i)=>({...p,numbers:[i+1],type:'AUDIO',options:[]}));
 const first=exam.speaking.part1.topics.flatMap(t=>t.questions);
 if(first.length)sections.push({id:'speaking-part1',skill:'speaking',title:'Part 1',subtitle:'Introduction & interview · 4–5 minutes',content:content(),groups:[],questions:audio(first)});
 const cue=exam.speaking.part2.cueCard;
 if(cue)sections.push({id:cue._id,skill:'speaking',title:'Part 2',subtitle:'Prepare for 1 minute, then speak for up to 2 minutes.',content:cue.content,bulletPoints:cue.bulletPoints,groups:[],questions:audio([cue,...exam.speaking.part2.followUpQuestions]).map((q,i)=>i?q:{...q,preparationSeconds:60,recordingLimitSeconds:120})});
 if(exam.speaking.part3.questions.length)sections.push({id:'speaking-part3',skill:'speaking',title:'Part 3',subtitle:'Discussion · 4–5 minutes',content:content(),groups:[],questions:audio(exam.speaking.part3.questions)});
 }return sections;
}
export const WRITING_TASK_TYPES={task1:[['BAR_CHART','Bar chart'],['LINE_GRAPH','Line graph'],['PIE_CHART','Pie chart'],['TABLE','Table'],['MAP','Map'],['PROCESS','Process / diagram'],['MIXED','Mixed visuals'],['OTHER','Other']],task2:[['OPINION','Opinion / agree or disagree'],['DISCUSSION','Discuss both views'],['ADVANTAGES_DISADVANTAGES','Advantages / disadvantages'],['PROBLEM_SOLUTION','Problem / solution'],['TWO_PART','Two-part question'],['OTHER','Other']]};
