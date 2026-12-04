import mongoose from 'mongoose';
import { AttemptModel, CommonModel, ExamModel } from '../models/index.js';
import { seedCommonFormats } from '../seeds/common.seed.js';
import { settings } from './config.js';

/** Keep historical answers; copy identity into each session before removing user references. */
export async function migrateLegacyAttempts(): Promise<void> {
  const database = mongoose.connection.db!;
  const indexes = await AttemptModel.collection.indexes();
  for (const index of indexes) {
    if (index.name && Object.keys(index.key).includes('studentId')) await AttemptModel.collection.dropIndex(index.name);
  }
  const hasUsers = await database.listCollections({ name: 'users' }).hasNext();
  const cursor = AttemptModel.collection.find({ studentId: { $exists: true } });
  for await (const legacy of cursor) {
    const user = hasUsers ? await database.collection('users').findOne({ _id: legacy.studentId }) : null;
    const fullName = typeof user?.fullName === 'string' ? user.fullName : 'Legacy learner';
    const email = typeof user?.email === 'string' ? user.email : '';
    await AttemptModel.collection.updateOne({ _id: legacy._id, studentId: legacy.studentId }, {
      $set: {
        learner: legacy.learner ?? { fullName, email, phone: '', className: '' },
        invitedAt: legacy.startedAt ?? legacy.createdAt ?? new Date(),
        ...(legacy.grading?.gradedBy ? { 'grading.gradedBy': settings.teacherUsername } : {}),
      },
      $unset: { studentId: '' },
    });
  }
}
/** Initialize the current schema; legacy data upgrades require explicit opt-in. */
export async function initializeDatabase({ migrateLegacy = false }: { migrateLegacy?: boolean } = {}): Promise<void> {
  for (const model of [CommonModel, ExamModel, AttemptModel]) await model.createCollection();
  if (migrateLegacy) await migrateLegacyAttempts();
  for (const model of [CommonModel, ExamModel, AttemptModel]) await model.createIndexes();
  await seedCommonFormats();
}