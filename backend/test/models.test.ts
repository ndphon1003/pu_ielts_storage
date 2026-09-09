import assert from 'node:assert/strict';
import test from 'node:test';
import { Types } from 'mongoose';
import { AttemptModel, CommonModel, ExamFormatModel, ExamModel, QuestionFormatModel, UserModel } from '../src/models/index.js';
import { assertAnswerMapping, getExamQuestions } from '../src/models/validation/answer-mapping.js';
import { academicFormat, questionFormats } from '../src/seeds/common.seed.js';
import { academicV1 } from './fixtures/academic-v1.js';

test('Academic v2 requires complete timing while the original v1 remains valid', async () => {
  const legacy = new ExamFormatModel(academicV1);
  await legacy.validate();
  assert.equal(legacy.config.speaking?.part1, undefined);
  const incomplete = new ExamFormatModel({ ...academicV1, version: 2 });
  await assert.rejects(incomplete.validate(), /Required for IELTS Academic v2/);
  const complete = new ExamFormatModel(academicFormat);
  await complete.validate();
  assert.equal(complete.config.speaking?.part1?.suggestedMinSeconds, 240);
  assert.equal(complete.config.speaking?.part2?.suggestedMaxSeconds, 240);
  assert.equal(complete.config.speaking?.part3?.suggestedMaxSeconds, 300);
});

test('format validation rejects conflicting question counts and reversed timing ranges', async () => {
  const wrongCount = new ExamFormatModel(academicFormat);
  wrongCount.config.listening!.questionCount = 39;
  await assert.rejects(wrongCount.validate(), /Question count/);
  const reversed = new ExamFormatModel(academicFormat);
  reversed.config.speaking!.part1!.suggestedMinSeconds = 400;
  await assert.rejects(reversed.validate(), /Maximum duration/);
});

test('models use exactly four collections and common discriminators share a collection', () => {
  assert.deepEqual([UserModel, CommonModel, ExamModel, AttemptModel].map(model => model.collection.name), ['users', 'common', 'exams', 'attempts']);
  assert.equal(ExamFormatModel.collection.name, 'common');
  assert.equal(QuestionFormatModel.collection.name, 'common');
});

test('users normalize email, default to STUDENT, and omit the password hash from JSON', async () => {
  const user = new UserModel({ fullName: 'Student', email: ' Student@Example.com ', passwordHash: 'already-hashed-value' });
  await user.validate();
  assert.equal(user.email, 'student@example.com');
  assert.equal(user.role, 'STUDENT');
  assert.equal('passwordHash' in user.toJSON(), false);
  user.set('role', 'ADMIN');
  await assert.rejects(user.validate(), /role/);
});

test('all default common formats validate without a running database', async () => {
  await new ExamFormatModel(academicFormat).validate();
  for (const { code, ...config } of questionFormats) {
    await new QuestionFormatModel({ code, name: code, config }).validate();
  }
  await assert.rejects(new CommonModel({ code: 'UNKNOWN', name: 'Invalid' }).validate(), /type/);
  await assert.rejects(new QuestionFormatModel({ code: 'INVALID', name: 'Invalid', config: { allowedSkills: [], answerType: 'TEXT' } }).validate(), /skill/i);
});

function makeExam() {
  return new ExamModel({
    title: 'Practice', formatId: new Types.ObjectId(),
    reading: { passages: [{ number: 1, questionGroups: [{
      formatId: new Types.ObjectId(), questions: [{ numbers: [1] }, { numbers: [2, 3] }],
    }] }] },
    writing: { task1: { content: { text: 'Describe the chart.' } } },
    speaking: { part2: { cueCard: { content: { text: 'Describe a place.' }, bulletPoints: ['Where it is'] } } },
  });
}

test('exam questions receive stable IDs and writing/cue cards are included in the answer mapping', async () => {
  const exam = makeExam();
  await exam.validate();
  const questions = getExamQuestions(exam);
  assert.equal(questions.length, 4);
  assert.equal(new Set(questions.map(question => question.id)).size, 4);
  const restored = new ExamModel(exam.toObject());
  assert.deepEqual(getExamQuestions(restored).map(question => question.id), questions.map(question => question.id));
  assert.deepEqual(questions.map(question => question.skill), ['reading', 'reading', 'writing', 'speaking']);
});

test('duplicate question IDs and overlapping question numbers are rejected', async () => {
  const exam = makeExam();
  const group = exam.reading!.passages[0]!.questionGroups[0]!;
  group.questions[1]!._id = group.questions[0]!._id;
  await assert.rejects(exam.validate(), /Duplicate question ID/);
  group.questions[1]!._id = 'different_id';
  group.questions[1]!.numbers = [1, 2];
  await assert.rejects(exam.validate(), /Duplicate question number/);
});

test('attempt maps serialize as keyed JSON objects and do not duplicate the exam structure', async () => {
  const attempt = new AttemptModel({ examId: new Types.ObjectId(), studentId: new Types.ObjectId(), answers: { reading: { rq_01: { text: 'library' } } } });
  await attempt.validate();
  const json = JSON.parse(JSON.stringify(attempt));
  assert.deepEqual(json.answers.reading, { rq_01: { text: 'library' } });
  assert.deepEqual(json.answers.writing, {});
});

test('ambiguous answers and invalid grading lifecycle are rejected', async () => {
  const attempt = new AttemptModel({ examId: new Types.ObjectId(), studentId: new Types.ObjectId(), answers: { reading: { rq_01: { text: 'A', selectedOptionIds: ['a'] } } } });
  await assert.rejects(attempt.validate(), /exactly one/);
  attempt.answers!.reading.clear();
  attempt.status = 'SUBMITTED';
  await assert.rejects(attempt.validate(), /submittedAt/);
  attempt.submittedAt = new Date();
  await attempt.validate();
  attempt.status = 'GRADED';
  await assert.rejects(attempt.validate(), /gradedAt/);
});

test('answer mapping rejects wrong question IDs, skills, types, and option IDs', () => {
  const format = new QuestionFormatModel({ code: 'TFNG', name: 'TFNG', config: {
    allowedSkills: ['READING'], answerType: 'SINGLE_CHOICE', options: [{ id: 'true', label: 'TRUE' }],
  } });
  const questions = [{ id: 'rq_01', skill: 'reading' as const, formatId: format._id.toString() }];
  const formats = [format];
  assert.doesNotThrow(() => assertAnswerMapping(questions, formats, { reading: new Map([['rq_01', { selectedOptionIds: ['true'] }]]) }, true));
  assert.throws(() => assertAnswerMapping(questions, formats, { reading: new Map([['missing', { text: 'x' }]]) }, false), /Unknown/);
  assert.throws(() => assertAnswerMapping(questions, formats, { listening: new Map([['rq_01', { selectedOptionIds: ['true'] }]]) }, false), /Unknown/);
  assert.throws(() => assertAnswerMapping(questions, formats, { reading: new Map([['rq_01', { text: 'true' }]]) }, false), /selectedOptionIds/);
  assert.throws(() => assertAnswerMapping(questions, formats, { reading: new Map([['rq_01', { selectedOptionIds: ['unknown'] }]]) }, false), /invalid/);
});

test('multiple choice allows partial drafts but requires the selection count when submitted', () => {
  const format = new QuestionFormatModel({ code: 'MULTI', name: 'Multiple', config: {
    allowedSkills: ['LISTENING'], answerType: 'MULTIPLE_CHOICE', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }],
  } });
  const questions = [{ id: 'lq_01', skill: 'listening' as const, formatId: format._id.toString(), answerSlots: 2 }];
  const answers = { listening: new Map([['lq_01', { selectedOptionIds: ['a'] }]]) };
  assert.doesNotThrow(() => assertAnswerMapping(questions, [format], answers, false));
  assert.throws(() => assertAnswerMapping(questions, [format], answers, true), /2 selections/);
  answers.listening.set('lq_01', { selectedOptionIds: ['a', 'b'] });
  assert.doesNotThrow(() => assertAnswerMapping(questions, [format], answers, true));
});
