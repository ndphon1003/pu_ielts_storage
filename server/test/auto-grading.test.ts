import test from 'node:test';
import assert from 'node:assert/strict';
import {validateAnswerKey, gradeAutomatically} from '../src/services/auto-grading.js';
const exam={reading:{passages:[{questionGroups:[{type:'TEXT',questions:[{_id:'a',numbers:[1]}]},{type:'MULTIPLE_CHOICE',options:[{id:'x'},{id:'y'},{id:'z'}],questions:[{_id:'b',numbers:[2,3]}]},{type:'SINGLE_CHOICE',options:[{id:'i'},{id:'ii'}],questions:[{_id:'c',numbers:[4]}]}]}]}};
test('requires complete and valid keys',()=>{
 assert.throws(()=>validateAnswerKey(exam,{a:['word']},true));
 assert.throws(()=>validateAnswerKey(exam,{a:['word'],b:['x','x'],c:['i']},true));
 assert.throws(()=>validateAnswerKey(exam,{a:['word'],b:['x','y'],c:['bad']},true));
});
test('case, whitespace, alternatives, unordered choice and blank answers',()=>{
 const key=validateAnswerKey(exam,{a:['New York | NYC'],b:['x','y'],c:['ii']},true);
 const result=gradeAutomatically(exam,key,{reading:{a:{text:' NEW   york '},b:{selectedOptionIds:['z','y']}}});
 assert.deepEqual(result.skills.reading,{correct:2,total:4});
 assert.equal(result.points.b?.score,1);
 assert.equal(result.points.c?.score,0);
 assert.deepEqual(result.points.a?.correctAnswers,['New York | NYC']);
 assert.deepEqual(result.points.b?.correctAnswers,['x','y']);
 assert.deepEqual(result.points.c?.correctAnswers,['ii']);
 assert.equal(gradeAutomatically(exam,key,{reading:{a:{text:'NYC'},b:{selectedOptionIds:['y','x']},c:{selectedOptionIds:['ii']}}}).skills.reading?.correct,4);
});
