import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';
import { settings } from '../src/core/config.js';
import { initializeDatabase } from '../src/core/initialize-database.js';
import { issueToken } from '../src/core/jwt.js';
import { handleApi } from '../src/app.js';
import { AttemptModel } from '../src/models/attempt.model.js';

test('real API persists auto results and keeps answer keys private until submission', { skip: process.env.RUN_DB_TESTS !== '1', timeout: 30000 }, async () => {
  const dbName = 'pu_ielts_auto_test_' + randomUUID().replaceAll('-', '');
  const previousSecret = settings.jwtSecret;
  if (Buffer.byteLength(settings.jwtSecret)<32) settings.jwtSecret = randomBytes(32).toString('hex');
  try {
    await mongoose.connect(settings.mongodbUri, { dbName, serverSelectionTimeoutMS: 5000, autoCreate: false, autoIndex: false });
    await initializeDatabase();
    const teacher = issueToken();
    async function api(path: string, method='GET', token?: string, body?: unknown, expected=200) {
      const response = await handleApi(new Request('http://localhost/api/v1'+path, {
        method, headers: { 'Content-Type':'application/json', ...(token ? { Authorization:'Bearer '+token } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }));
      const data = await response.json();
      assert.equal(response.status, expected, JSON.stringify(data));
      return data;
    }
    const makeGroup = (id: string, number: number, type: string, formatCode: string, options: {id:string;label:string;text:string}[] = []) => ({
      _id: id+'g', type, formatCode, options, layout:'LIST', questions:[{_id:id,numbers:[number],content:{text:'Question'}}],
    });
    const payload = {
      title:'Automatic grading integration',status:'PUBLISHED',
      reading:{passages:[{_id:'p',number:1,content:{text:'Passage'},questionGroups:[
        makeGroup('r1',1,'TEXT','SHORT_ANSWER'),
        makeGroup('r2',2,'SINGLE_CHOICE','MATCHING_HEADINGS',[{id:'a',label:'A',text:'First'},{id:'b',label:'B',text:'Second'}]),
      ]}]},
      listening:{parts:[{_id:'l',number:1,questionGroups:[makeGroup('l1',1,'TEXT','SHORT_ANSWER')]}]},
      answerKey:{r1:['colour | color'],r2:['a'],l1:['nine']},
    };
    const {exam} = await api('/exams','POST',teacher,payload,201);
    assert.deepEqual(exam.answerKey,payload.answerKey);
    const {token,attempt} = await api('/exams/'+exam._id+'/invitations','POST',teacher,{},201);
    const {accessToken} = await api('/invitations/'+token+'/start','POST',undefined,{
      clientKey:randomBytes(32).toString('base64url'),learner:{fullName:'Test learner',email:'learner@example.test'},
    },201);
    const learnerExam = await api('/exams/'+exam._id,'GET',accessToken);
    assert.equal('answerKey' in learnerExam.exam,false);
    const active = await api('/attempts/'+attempt._id,'GET',accessToken);
    assert.equal('autoResult' in active.attempt,false);
    const submitted = await api('/attempts/'+attempt._id+'/submit','POST',accessToken,{
      answers:{reading:{r1:{text:' COLOR '},r2:{selectedOptionIds:['b']}},listening:{l1:{text:'nine'}}},elapsedSeconds:60,
    });
    assert.equal(submitted.attempt.status,'SUBMITTED');
    assert.deepEqual(submitted.attempt.autoResult.skills,{reading:{correct:1,total:2},listening:{correct:1,total:1}});
    assert.deepEqual(submitted.attempt.autoResult.points.r2.correctAnswers,['a']);
    assert.equal(submitted.attempt.autoResult.points.l1.score,1);
    const reloaded = await api('/attempts/'+attempt._id,'GET',accessToken);
    assert.deepEqual(reloaded.attempt.autoResult,submitted.attempt.autoResult);
    assert.equal(reloaded.attempt.grading.releasedAt,null);
    assert.equal((await api('/attempts/'+attempt._id,'GET',teacher)).attempt.grading.questionFeedback.r1.score,1);
    await api('/attempts/'+attempt._id+'/progress','PUT',accessToken,{answers:{},elapsedSeconds:61},409);
    // Saving and publishing teacher feedback must not erase or add auto points twice.
    const gradingPath = '/attempts/'+attempt._id+'/grading';
    const original = (await api('/attempts/'+attempt._id,'GET',teacher)).attempt;
    assert.ok(Object.hasOwn(original.grading,'gradedBy'));
    const editable = {
      skillScores:{reading:5,listening:6},
      questionFeedback:{r1:{score:0,comment:'Good spelling'},r2:{score:1,comment:'Review this choice'}},
      overallFeedback:'Keep practising',
    };
    const savedGrade = (await api(gradingPath,'PUT',teacher,{grading:editable,publish:false})).attempt;
    assert.equal(savedGrade.status,'SUBMITTED');
    assert.equal(savedGrade.grading.questionFeedback.r1.score,1);
    assert.equal(savedGrade.grading.questionFeedback.r2.score,0);
    assert.equal(savedGrade.grading.questionFeedback.l1.score,1);
    assert.equal(savedGrade.grading.questionFeedback.r1.comment,'Good spelling');
    assert.deepEqual(savedGrade.autoResult,submitted.attempt.autoResult);
    const privateResult = (await api('/attempts/'+attempt._id,'GET',accessToken)).attempt;
    assert.equal(privateResult.grading.overallFeedback,'');
    assert.deepEqual(privateResult.autoResult,submitted.attempt.autoResult);
    for (let i=0;i<2;i++) {
      const published = (await api(gradingPath,'PUT',teacher,{grading:editable,publish:true})).attempt;
      assert.equal(published.status,'GRADED');
      assert.ok(published.grading.releasedAt);
      assert.deepEqual(published.autoResult,submitted.attempt.autoResult);
      assert.equal(published.grading.questionFeedback.r1.score,1);
      assert.equal(published.grading.questionFeedback.r2.score,0);
      assert.equal(published.grading.questionFeedback.l1.score,1);
    }
    const released = (await api('/attempts/'+attempt._id,'GET',accessToken)).attempt;
    assert.equal(released.grading.overallFeedback,'Keep practising');
    assert.deepEqual(released.autoResult,submitted.attempt.autoResult);
    // Timed exam uses a server deadline, monotonic tab count and last saved answers.
    await api('/exams','POST',teacher,{...payload,durationMinutes:0},400);
    const timedPayload = {...payload,durationMinutes:1};
    const timedExam = (await api('/exams','POST',teacher,timedPayload,201)).exam;
    assert.equal(timedExam.durationMinutes,1);
    const invite = await api('/exams/'+timedExam._id+'/invitations','POST',teacher,{},201);
    const started = await api('/invitations/'+invite.token+'/start','POST',undefined,{
      clientKey:randomBytes(32).toString('base64url'),learner:{fullName:'Timed learner',email:'timed@example.test'},
    },201);
    const id = started.attempt._id, auth = started.accessToken;
    assert.equal(Date.parse(started.attempt.deadlineAt)-Date.parse(started.attempt.startedAt),60000);
    const savedAnswers = {reading:{r1:{text:'color'}},listening:{}};
    await api('/attempts/'+id+'/progress','PUT',auth,{answers:savedAnswers,elapsedSeconds:0,tabSwitchCount:2});
    const saved = await api('/attempts/'+id+'/progress','PUT',auth,{answers:savedAnswers,elapsedSeconds:0,tabSwitchCount:1});
    assert.equal(saved.attempt.tabSwitchCount,2);
    assert.equal(saved.attempt.deadlineAt,started.attempt.deadlineAt);
    // Move both timestamps back, simulating expiry without waiting a minute.
    await AttemptModel.updateOne({_id:id},{$set:{startedAt:new Date(Date.now()-61000),deadlineAt:new Date(Date.now()-1000)}});
    const late = await api('/attempts/'+id+'/progress','PUT',auth,{
      answers:{reading:{r1:{text:'wrong'},r2:{selectedOptionIds:['a']}}},elapsedSeconds:999,tabSwitchCount:3,
    });
    assert.equal(late.attempt.status,'SUBMITTED');
    assert.equal(late.attempt.timedOut,true);
    assert.equal(late.attempt.elapsedSeconds,60);
    assert.equal(late.attempt.tabSwitchCount,2);
    assert.equal(late.attempt.answers.reading.r1.text,'color');
    assert.equal(late.attempt.autoResult.skills.reading.correct,1);
    assert.equal(late.attempt.autoResult.points.r2.score,0);
    const teacherResult = await api('/attempts/'+id,'GET',teacher);
    assert.equal(teacherResult.attempt.timedOut,true);
    await api('/attempts/'+id+'/progress','PUT',auth,{answers:{},elapsedSeconds:61},409);
  } finally {
    const db=mongoose.connection.db;
    if(db?.databaseName===dbName && /^pu_ielts_auto_test_[a-f0-9]{32}$/.test(dbName)) await db.dropDatabase();
    await mongoose.disconnect();
    settings.jwtSecret=previousSecret;
  }
});
