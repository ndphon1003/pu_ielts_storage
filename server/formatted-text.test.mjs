import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeText,isFormatted,parseBlocks,plainText,nextSlot} from '../lib/formatted-text.mjs';
import {emptyExam,enableSkill,syncTemplateQuestions,setLayout} from '../lib/exam-editor-model.mjs';

test('plain text remains literal; formatted blocks and answer slots retain numbers',()=>{
 const old='**Literal**\n[7]';
 assert.equal(isFormatted(old),false);
 assert.equal(parseBlocks(old,{slots:true})[0].children[0].text,'**Literal**');
 const value=encodeText(':center: # Heading\n- **Annual [7]**\n:indent2: 1. __Workers__ [8]');
 const blocks=parseBlocks(value,{slots:true});
 assert.equal(blocks[0].kind,'heading1');
 assert.equal(blocks[0].align,'center');
 assert.equal(blocks[1].children[0].type,'bold');
 assert.deepEqual(blocks[1].children[0].children.at(-1),{type:'slot',number:7});
 assert.equal(blocks[2].indent,2);
 assert.equal(blocks[2].kind,'number');
 assert.equal(plainText(value),'Heading\n- Annual [7]\n1. Workers [8]');
 assert.equal(nextSlot(value,7),9);
 assert.equal(nextSlot('[7] [9]',7),8);
});
test('formatting preserves question ids and layout changes remove markup',()=>{
 const exam=emptyExam();enableSkill(exam,'reading');
 const group=exam.reading.passages[0].questionGroups[0];setLayout(group,'INLINE');
 const original=group.questions[0]._id;
 group.template=encodeText('# Heading\n- **Answer [1]**\n- Answer [2]');
 assert.equal(syncTemplateQuestions(exam,group),'synced');
 assert.equal(group.questions[0]._id,original);
 assert.equal(group.questions.length,2);
 setLayout(group,'TABLE');
 assert.equal(isFormatted(group.template),false);
 assert.equal(group.template.includes('[1]'),true);
});
test('HTML and scripts are only text',()=>{
 const b=parseBlocks(encodeText('<script>alert(1)</script>'));
 assert.equal(b[0].children[0].type,'text');
 assert.equal(b[0].children[0].text,'<script>alert(1)</script>');
});
