// Answer keys use stable question and option IDs, not option labels or array indexes.
type Key = Record<string, string[]>;
type Question = { id: string; skill: 'listening' | 'reading'; type: string; slots: number; options: string[] };
function questions(exam: any): Question[] {
  const result: Question[] = [];
  for (const skill of ['listening','reading'] as const) {
    const sections = skill === 'listening' ? exam.listening?.parts : exam.reading?.passages;
    for (const section of sections ?? []) for (const group of section.questionGroups ?? []) for (const q of group.questions ?? []) {
      result.push({id: q._id, skill, type: group.type, slots: q.numbers.length,
        options: (q.options?.length ? q.options : group.options ?? []).map((o: {id:string}) => o.id)});
    }
  }
  return result;
}
export const normalizeText = (value: string) => value.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
export function validateAnswerKey(exam: any, raw: unknown, complete: boolean): Key {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Answer key must be an object');
  const key: Key = Object.create(null);
  const refs = new Map(questions(exam).map(q=>[q.id,q]));
  for (const [id, values] of Object.entries(raw)) {
    const q=refs.get(id);
    if (!q || !Array.isArray(values) || values.length !== q.slots || values.some(v=>typeof v!=='string'||v.length>2000))
      throw new Error('Invalid answer key for question '+id);
    if (q.type==='TEXT') {
      if (q.slots!==1) throw new Error('Text questions must have one numbered answer');
      if (!values[0].split('|').every((v:string)=>!!normalizeText(v))) {
        if (!complete && !values[0].trim()) continue;
        throw new Error('Enter non-empty accepted answers for question '+id);
      }
    } else {
      if (values.some(v=>v && !q.options.includes(v)) || new Set(values.filter(Boolean)).size!==values.filter(Boolean).length)
        throw new Error('Invalid or duplicate correct options for question '+id);
      if (values.some(v=>!v)) { if (complete) throw new Error('Complete all answers for question '+id); else continue; }
    }
    key[id]=values;
  }
  if (complete && [...refs.keys()].some(id=>!Object.hasOwn(key,id))) throw new Error('Complete every Listening and Reading answer before publishing');
  return key;
}
export function gradeAutomatically(exam: any, key: Key, answers: Record<string, Record<string, unknown>>) {
  const skills: Record<string,{correct:number;total:number}> = {};
  const points: Record<string,{score:number;total:number;skill:string;correctAnswers:string[]}> = Object.create(null);
  const feedback: Record<string,{score:number;comment:string}> = Object.create(null);
  for (const q of questions(exam)) {
    const expected=key[q.id];
    if (!expected) continue;
    const actual=answers[q.skill]?.[q.id] as {text?:string;selectedOptionIds?:string[]}|undefined;
    let score=0;
    if(q.type==='TEXT') {
      const value=normalizeText(actual?.text??'');
      score=value && expected[0]!.split('|').some(v=>normalizeText(v)===value) ? 1 : 0;
    } else {
      const selected=new Set(actual?.selectedOptionIds??[]);
      score=expected.filter(id=>selected.has(id)).length;
    }
    const summary=skills[q.skill]??={correct:0,total:0};
    summary.correct+=score;summary.total+=q.slots;
    points[q.id]={score,total:q.slots,skill:q.skill,correctAnswers:[...expected]};
    feedback[q.id]={score,comment:''};
  }
  return {skills,points,feedback};
}
