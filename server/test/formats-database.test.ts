import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';
import { settings } from '../src/core/config.js';
import { initializeDatabase } from '../src/core/initialize-database.js';
import { QuestionFormatModel, ExamFormatModel, ExamModel, AttemptModel } from '../src/models/index.js';
import { parseExamPayload, serializeExams } from '../src/services/exam.service.js';
import { QUESTION_FORMATS } from '../../frontend/src/app/core/models/question-formats.ts';

test('format migration preserves v1; every format persists and accepts answers in MongoDB', { skip: process.env.RUN_DB_TESTS !== '1', timeout: 30000 }, async () => {
  const dbName = `pu_ielts_storage_formats_test_${randomUUID().replaceAll('-', '')}`;
  try {
    await mongoose.connect(settings.mongodbUri, { dbName, serverSelectionTimeoutMS: 5000, autoCreate: false, autoIndex: false });
    await QuestionFormatModel.createCollection();
    const legacy = await QuestionFormatModel.create({ code: 'SUMMARY_COMPLETION', version: 1, name: 'Summary', config: { allowedSkills: ['READING'], answerType: 'TEXT' } });
    await initializeDatabase();
    await initializeDatabase();
    assert.deepEqual((await QuestionFormatModel.findById(legacy._id).orFail()).config.allowedSkills, ['READING']);
    assert.ok((await QuestionFormatModel.findOne({ code: 'SUMMARY_COMPLETION', version: 2 }).orFail()).config.allowedSkills.includes('LISTENING'));
    const skillGroups = (skill: 'reading' | 'listening') => {
      let number = 1;
      return QUESTION_FORMATS.filter(f => f.skills.includes(skill)).map((f, index) => {
        const numbers = f.type === 'MULTIPLE_CHOICE' ? [number++, number++] : [number++];
        const id = `${skill}_q${index}`;
        return { _id: `${skill}_g${index}`, type: f.type, formatCode: f.code, options: f.preset ? f.preset.map(label => ({ id: label.toLowerCase().replaceAll(' ', '_'), label, text: '' })) : [{ id: 'a', label: 'A', text: 'Alpha' }, { id: 'b', label: 'B', text: 'Beta' }],
          layout: f.type === 'TEXT' ? 'INLINE' : 'LIST', template: `A gap [${numbers[0]}].`, wordLimit: 3,
          questions: [{ _id: id, numbers, content: { text: 'Question' }, ...(f.type === 'MULTIPLE_CHOICE' ? { requiredSelections: 2 } : {}) }] };
      });
    };
    const parsed = await parseExamPayload({ title: 'All formats', status: 'PUBLISHED', reading: { passages: [{ _id: 'p', number: 1, content: { text: 'Passage' }, questionGroups: skillGroups('reading') }] }, listening: { parts: [{ _id: 'l', number: 1, questionGroups: skillGroups('listening') }] }, writing: { task1: { _id: 'w', taskType: 'PROCESS', content: { text: 'Describe the process.' } } } });
    const format = await ExamFormatModel.findOne({ code: 'IELTS_ACADEMIC', version: 2 }).orFail();
    const exam = await ExamModel.create({ ...parsed, formatId: format._id });
    const [serialized] = await serializeExams([await ExamModel.findById(exam._id).orFail()]);
    const roundTrip = await parseExamPayload(serialized);
    const copy = await ExamModel.create({ ...roundTrip, status: 'DRAFT', formatId: format._id });
    assert.equal(copy.writing!.task1!.taskType, 'PROCESS');
    const answers: Record<string, Record<string, unknown>> = { reading: {}, listening: {}, writing: {}, speaking: {} };
    for (const skill of ['reading', 'listening'] as const) {
      const sections = skill === 'reading' ? exam.reading!.passages : exam.listening!.parts;
      for (const section of sections) for (const group of section.questionGroups) {
        const qFormat = await QuestionFormatModel.findById(group.formatId).orFail();
        for (const question of group.questions) {
          answers[skill]![question._id] = qFormat.config.answerType === 'TEXT' ? { text: 'answer' } : { selectedOptionIds: group.options.slice(0, qFormat.config.answerType === 'MULTIPLE_CHOICE' ? 2 : 1).map(o => o.id) };
        }
      }
    }
    const attempt = await AttemptModel.create({ examId: exam._id, learner: { fullName: 'Format Learner', email: 'formats@example.test' }, startedAt: new Date(), answers, status: 'SUBMITTED', submittedAt: new Date() });
    assert.equal((await AttemptModel.findById(attempt._id).orFail()).answers!.listening.size, Object.keys(answers.listening!).length);
  } finally {
    const database = mongoose.connection.db;
    if (database?.databaseName === dbName && /^pu_ielts_storage_formats_test_[a-f0-9]{32}$/.test(dbName)) await database.dropDatabase();
    await mongoose.disconnect();
  }
});
