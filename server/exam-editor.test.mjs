import test from 'node:test';
import assert from 'node:assert/strict';
import {QUESTION_FORMATS,examSections,effectiveQuestions} from '../lib/exam-model.mjs';
import {emptyExam,enableSkill,setFormat,syncTemplateQuestions,newGroup,renumber,examValidationError,missingSections,removeExamSection,addExamSection} from '../lib/exam-editor-model.mjs';
test('catalog preserves 27 reading/listening formats',()=>assert.equal(QUESTION_FORMATS.length,27));
test('new exam with four skills has twelve sections',()=>{const exam=emptyExam();for(const s of ['reading','listening','writing','speaking'])enableSkill(exam,s);assert.equal(examSections(exam).length,12);});
test('table slots grow without discarding authored prompts',()=>{const exam=emptyExam();enableSkill(exam,'reading');const p=exam.reading.passages[0];const group=p.questionGroups[0];setFormat(exam,group,'TABLE_COMPLETION','reading');group.template='Place | Time\nLibrary | [1]\nGym | [2]';assert.equal(syncTemplateQuestions(exam,group),'synced');assert.equal(group.questions.length,2);group.questions[1].content.text='Preserve me';group.template='Library | [1]';assert.equal(syncTemplateQuestions(exam,group,true),'protected');assert.equal(group.questions.length,2);});
test('preset choices inherit option IDs and publishing requires content',()=>{const exam=emptyExam();exam.title='Reading';enableSkill(exam,'reading');exam.reading.passages.splice(1);const p=exam.reading.passages[0],g=p.questionGroups[0];setFormat(exam,g,'TRUE_FALSE_NOT_GIVEN','reading');assert.deepEqual(effectiveQuestions(g)[0].options.map(o=>o.label),['TRUE','FALSE','NOT GIVEN']);assert.ok(examValidationError(exam));p.content.text='Reading passage';g.questions[0].content.text='Prompt';assert.equal(examValidationError(exam),null);});

import {tableRows,tableTemplate,applyTableRows,nextTableSlot,tableIssue} from '../lib/table-builder.mjs';
test('visual table edits preserve IDs and renumber gaps and following groups',()=>{
 const exam=emptyExam();enableSkill(exam,'reading');
 const groups=exam.reading.passages[0].questionGroups,g=groups[0];setFormat(exam,g,'TABLE_COMPLETION','reading');
 const original=g.questions[0];original.content.text='Keep existing metadata';
 const following=newGroup();groups.push(following);renumber(exam);
 applyTableRows(exam,g,[['Place','Opening time'],['Library','[1]']]);
 const next=nextTableSlot(exam,g);
 applyTableRows(exam,g,[['Place','Opening time','Notes'],['Gym','['+next+']',''],['Library','[1]','']],{add:true});
 assert.equal(g.questions[1]._id,original._id);
 assert.equal(g.questions[1].content.text,'Keep existing metadata');
 assert.deepEqual(g.questions.map(q=>q.numbers[0]),[1,2]);
 assert.match(g.template,/Gym \| \[1\]/);assert.match(g.template,/Library \| \[2\]/);
 assert.deepEqual(following.questions[0].numbers,[3]);
 const unchanged=g.template;
 assert.throws(()=>applyTableRows(exam,g,[['Gym','[1]']]),/Remove answer/);
 assert.equal(g.template,unchanged);
 applyTableRows(exam,g,[['Place','Opening time'],['Library','[2]']],{remove:true});
 assert.equal(g.questions[0]._id,original._id);assert.equal(g.questions[0].numbers[0],1);
 assert.equal(following.questions[0].numbers[0],2);assert.equal(tableIssue(g),'');
});
test('table rows round trip empty cells, trailing spaces and legacy uneven rows',()=>{
 const rows=[['Place','Opening time',''],['Gym ','[2]','Note']];
 assert.deepEqual(tableRows(tableTemplate(rows)),rows);
 assert.deepEqual(tableRows('Place | Time\nGym'),[['Place','Time'],['Gym','']]);
});
test('invalid or destructive grid edits are rejected without changing questions',()=>{
 const exam=emptyExam();enableSkill(exam,'reading');const g=exam.reading.passages[0].questionGroups[0];
 setFormat(exam,g,'TABLE_COMPLETION','reading');const original=g.questions[0]._id,template=g.template;
 assert.throws(()=>applyTableRows(exam,g,[['[1]','[1]']],{add:true}),/unique/);
 assert.throws(()=>applyTableRows(exam,g,[['[1] | extra']]),/rectangular/);
 assert.throws(()=>applyTableRows(exam,g,[['No slots']],{remove:true}),/1–100/);
 assert.equal(g.questions[0]._id,original);assert.equal(g.template,template);
});

test('restore missing Reading passage without resetting surviving content or question IDs',()=>{
 const exam=emptyExam();enableSkill(exam,'reading');const [one,two,three]=exam.reading.passages;
 two.content.text='Removed text';three.content.text='Keep this';const id=three.questionGroups[0].questions[0]._id;
 const snapshot=removeExamSection(exam,'reading',2);
 assert.deepEqual(missingSections(exam,'reading'),[2]);assert.equal(three.questionGroups[0].questions[0].numbers[0],2);
 three.content.text='Edited after removal';assert.equal(addExamSection(exam,'reading',2,snapshot),true);
 assert.equal(exam.reading.passages[1].content.text,'Removed text');assert.equal(exam.reading.passages[2].content.text,'Edited after removal');
 assert.equal(three.questionGroups[0].questions[0]._id,id);assert.deepEqual(three.questionGroups[0].questions[0].numbers,[3]);
 assert.equal(addExamSection(exam,'reading',2),false);assert.equal(addExamSection(exam,'reading',4),false);
 removeExamSection(exam,'reading',2);assert.equal(addExamSection(exam,'reading',2),true);assert.notEqual(exam.reading.passages[1]._id,two._id);
});
test('every skill supports adding back all missing sections and restoring original snapshots',()=>{
 for(const [skill,max] of [['reading',3],['listening',4],['writing',2],['speaking',3]]){
  const exam=emptyExam();enableSkill(exam,skill);const ids=examSections(exam).map(s=>s.id);
  const snapshots=Array.from({length:max},(_,i)=>removeExamSection(exam,skill,i+1));
  assert.equal(examSections(exam).length,0);assert.deepEqual(missingSections(exam,skill),Array.from({length:max},(_,i)=>i+1));
  for(const snap of snapshots.reverse())assert.equal(addExamSection(exam,skill,snap.number,snap),true);
  assert.deepEqual(examSections(exam).map(s=>s.id),ids);assert.deepEqual(missingSections(exam,skill),[]);
 }
});
