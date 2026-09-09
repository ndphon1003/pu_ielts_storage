import { AttemptModel, CommonModel, ExamModel, UserModel } from '../models/index.js';
import { seedCommonFormats } from '../seeds/common.seed.js';

export async function initializeDatabase(): Promise<void> {
  // createIndexes adds missing indexes; it does not drop existing indexes/data.
  for (const model of [UserModel, CommonModel, ExamModel, AttemptModel]) {
    await model.createCollection();
    await model.createIndexes();
  }
  await seedCommonFormats();
}
