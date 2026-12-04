import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import mongoose, { Types } from 'mongoose';
import { settings } from '../src/core/config.js';
import { initializeDatabase } from '../src/core/initialize-database.js';
import { AttemptModel, CommonModel, ExamFormatModel, ExamModel } from '../src/models/index.js';
import { academicFormat, questionFormats } from '../src/seeds/common.seed.js';

test('migration snapshots legacy learners, removes user indexes and preserves historical answers', { skip: process.env.RUN_DB_TESTS !== '1', timeout: 30000 }, async () => {
  const dbName = 'pu_ielts_storage_test_' + randomUUID().replaceAll('-', '');
  try {
    await mongoose.connect(settings.mongodbUri, { dbName, serverSelectionTimeoutMS: 5000, autoCreate: false, autoIndex: false });
    await initializeDatabase();
    const count = await CommonModel.countDocuments();
    const format = await ExamFormatModel.findOne({ code: 'IELTS_ACADEMIC', version: 2 }).orFail();
    const exam = await ExamModel.create({ title: 'History', formatId: format._id, status: 'PUBLISHED', writing: { task1: { _id: 'w1', content: { text: 'Describe the chart.' } } } });
    const id = new Types.ObjectId();
    const studentId = new Types.ObjectId();
    const teacherId = new Types.ObjectId();
    const db = mongoose.connection.db!;
    await db.collection('users').insertOne({ _id: studentId, fullName: 'Legacy Learner', email: 'legacy@example.test', passwordHash: 'preserved-archive' });
    await AttemptModel.collection.createIndex({ examId: 1, studentId: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'IN_PROGRESS' } });
    const now = new Date();
    await AttemptModel.collection.insertOne({ _id: id, __v: 0, examId: exam._id, studentId, status: 'GRADED', startedAt: now, submittedAt: now, createdAt: now, answers: { writing: { w1: { text: 'Historical essay.' } } }, grading: { gradedBy: teacherId, gradedAt: now, releasedAt: now, skillScores: { writing: 7 }, overallFeedback: 'Keep this feedback.' } } as any);
    // Normal initialization never modifies the legacy archive, learner references or indexes.
    await initializeDatabase();
    assert.equal((await db.collection('attempts').findOne({ _id: id }))!.studentId.toString(), studentId.toString());
    assert.equal((await AttemptModel.collection.indexes()).some(index => 'studentId' in index.key), true);
    assert.equal((await db.collection('users').findOne({ _id: studentId }))!.passwordHash, 'preserved-archive');
    await initializeDatabase({ migrateLegacy: true });
    await initializeDatabase({ migrateLegacy: true });
    assert.equal(await CommonModel.countDocuments(), count);
    const historical = await AttemptModel.findById(id).orFail();
    assert.equal(historical.learner!.fullName, 'Legacy Learner');
    assert.equal(historical.learner!.email, 'legacy@example.test');
    assert.equal(historical.answers!.writing.get('w1')!.text, 'Historical essay.');
    assert.equal(historical.grading!.overallFeedback, 'Keep this feedback.');
    assert.equal(historical.grading!.gradedBy, settings.teacherUsername);
    assert.equal('studentId' in (await AttemptModel.collection.findOne({ _id: id }))!, false);
    assert.equal((await db.collection('users').findOne({ _id: studentId }))!.passwordHash, 'preserved-archive');
    assert.equal((await AttemptModel.collection.indexes()).some(index => 'studentId' in index.key), false);
    // This temporary database can operate after its legacy archive is removed.
    await db.collection('users').drop();
    for (let i = 0; i < 2; i++) await AttemptModel.create({ examId: exam._id, status: 'IN_PROGRESS', learner: { fullName: 'Same Learner', email: 'same@example.test' }, startedAt: new Date() });
    assert.equal(await AttemptModel.countDocuments(), 3);
    historical.grading!.overallFeedback = 'Updated teacher feedback.';
    await historical.save();
    assert.equal((await AttemptModel.findById(id).orFail()).grading!.overallFeedback, 'Updated teacher feedback.');
    assert.deepEqual((await db.listCollections().toArray()).map(c => c.name).sort(), ['attempts', 'common', 'exams']);
  } finally {
    const db = mongoose.connection.db;
    if (db?.databaseName === dbName && /^pu_ielts_storage_test_[a-f0-9]{32}$/.test(dbName)) await db.dropDatabase();
    await mongoose.disconnect();
  }
});

test('fresh initialization is idempotent and seeds only the current application schema', { skip: process.env.RUN_DB_TESTS !== '1', timeout: 30000 }, async () => {
  const dbName = 'pu_ielts_storage_test_' + randomUUID().replaceAll('-', '');
  try {
    await mongoose.connect(settings.mongodbUri, { dbName, serverSelectionTimeoutMS: 5000, autoCreate: false, autoIndex: false });
    await initializeDatabase();
    const db = mongoose.connection.db!;
    const initial = await CommonModel.find().sort({ _id: 1 }).lean();
    assert.equal(initial.length, 1 + questionFormats.length);
    assert.ok(await ExamFormatModel.exists({ code: academicFormat.code, version: academicFormat.version }));
    await initializeDatabase();
    assert.deepEqual(await CommonModel.find().sort({ _id: 1 }).lean(), initial);
    assert.deepEqual((await db.listCollections().toArray()).map(c => c.name).sort(), ['attempts', 'common', 'exams']);
    assert.equal(await ExamModel.countDocuments(), 0);
    assert.equal(await AttemptModel.countDocuments(), 0);
    for (const model of [CommonModel, ExamModel, AttemptModel]) {
      const indexes = await model.collection.indexes();
      for (const [key] of model.schema.indexes()) {
        assert.ok(indexes.some(index => JSON.stringify(index.key) === JSON.stringify(key)), 'Missing schema index');
      }
    }
  } finally {
    const db = mongoose.connection.db;
    if (db?.databaseName === dbName && /^pu_ielts_storage_test_[a-f0-9]{32}$/.test(dbName)) await db.dropDatabase();
    await mongoose.disconnect();
  }
});
