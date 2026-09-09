import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';
import { settings } from '../src/core/config.js';
import { initializeDatabase } from '../src/core/initialize-database.js';
import { AttemptModel, CommonModel, ExamFormatModel, ExamModel, QuestionFormatModel, UserModel } from '../src/models/index.js';
import { academicV1 } from './fixtures/academic-v1.js';

test('MongoDB standalone persistence, indexes, format references, and answer lifecycle', {
  skip: process.env.RUN_DB_TESTS !== '1',
  timeout: 30000,
}, async () => {
  // Only this randomly named test database is created/removed, never the app DB.
  const dbName = `pu_ielts_storage_test_${randomUUID().replaceAll('-', '')}`;
  try {
    await mongoose.connect(settings.mongodbUri, { dbName, serverSelectionTimeoutMS: 5000, autoCreate: false, autoIndex: false });
    await CommonModel.createCollection();
    await ExamModel.createCollection();
    const legacy = await ExamFormatModel.create(academicV1);
    const legacyExam = await ExamModel.create({ title: 'Existing v1 exam', formatId: legacy._id });
    const legacyBefore = await CommonModel.collection.findOne({ _id: legacy._id });
    await initializeDatabase();
    const initialCount = await CommonModel.countDocuments();
    await initializeDatabase();
    assert.equal(await CommonModel.countDocuments(), initialCount);
    assert.equal(await ExamFormatModel.countDocuments({ code: 'IELTS_ACADEMIC' }), 2);
    assert.deepEqual(await CommonModel.collection.findOne({ _id: legacy._id }), legacyBefore);
    assert.equal((await ExamModel.findById(legacyExam._id))!.formatId.toString(), legacy._id.toString());
    const collections = await mongoose.connection.db!.listCollections().toArray();
    assert.deepEqual(collections.map(collection => collection.name).sort(), ['attempts', 'common', 'exams', 'users']);

    const student = await UserModel.create({ fullName: 'Test Student', email: 'student@example.test', passwordHash: 'test-hash' });
    const teacher = await UserModel.create({ fullName: 'Test Teacher', email: 'teacher@example.test', passwordHash: 'test-hash', role: 'TEACHER' });
    await assert.rejects(UserModel.create({ fullName: 'Another Teacher', email: 'another@example.test', passwordHash: 'test-hash', role: 'TEACHER' }), /E11000/);
    await assert.rejects(UserModel.create({ fullName: 'Duplicate', email: 'STUDENT@example.test', passwordHash: 'test-hash' }), /E11000/);
    assert.equal((await UserModel.findById(student._id))!.passwordHash, undefined);

    const format = await ExamFormatModel.findOne({ code: 'IELTS_ACADEMIC', version: 2 }).orFail();
    assert.equal(format.config.listening?.approximateTimeSeconds, 1800);
    assert.equal(format.config.writing?.taskCount, 2);
    assert.equal(format.config.speaking?.part1?.suggestedMaxSeconds, 300);
    assert.equal(format.config.speaking?.part3?.suggestedMinSeconds, 240);
    const questionFormat = await QuestionFormatModel.findOne({ code: 'TRUE_FALSE_NOT_GIVEN' }).orFail();
    await assert.rejects(ExamModel.create({ title: 'Empty published exam', formatId: format._id, status: 'PUBLISHED', reading: { passages: [] } }), /at least one question/);
    format.config.writing!.task1.minWords = 999;
    await assert.rejects(format.save(), /immutable/);
    const exam = await ExamModel.create({ title: 'Integration Practice', formatId: format._id, status: 'PUBLISHED', reading: { passages: [{ number: 1, questionGroups: [{ formatId: questionFormat._id, questions: [{ _id: 'rq_01', numbers: [1] }] }] }] } });
    const attempt = await AttemptModel.create({ examId: exam._id, studentId: student._id });
    attempt.answers!.reading.set('rq_01', { selectedOptionIds: ['true'] });
    await attempt.save();
    const loaded = await AttemptModel.findById(attempt._id).orFail();
    assert.deepEqual(loaded.answers!.reading.get('rq_01')!.selectedOptionIds, ['true']);
    await assert.rejects(AttemptModel.create({ examId: exam._id, studentId: student._id, answers: { reading: { wrong_question: { text: 'x' } } } }), /Unknown/);
    await assert.rejects(AttemptModel.create({ examId: exam._id, studentId: teacher._id }), /STUDENT/);

    attempt.status = 'SUBMITTED';
    attempt.submittedAt = new Date();
    await attempt.save();
    attempt.answers!.reading.set('rq_01', { selectedOptionIds: ['false'] });
    await assert.rejects(attempt.save(), /cannot be edited/);

    const grading = await AttemptModel.findById(attempt._id).orFail();
    grading.status = 'GRADED';
    grading.grading!.gradedBy = teacher._id;
    grading.grading!.gradedAt = new Date();
    grading.grading!.releasedAt = new Date();
    grading.grading!.skillScores!.reading = 7;
    await grading.save();
    assert.equal((await AttemptModel.findById(attempt._id))!.grading!.skillScores!.reading, 7);

    exam.reading!.passages[0]!.title = 'Changed after publication';
    await assert.rejects(exam.save(), /locked/);
  } finally {
    const database = mongoose.connection.db;
    if (database && database.databaseName === dbName && /^pu_ielts_storage_test_[a-f0-9]{32}$/.test(dbName)) {
      await database.dropDatabase();
    }
    await mongoose.disconnect();
  }
});
