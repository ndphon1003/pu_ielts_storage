import { settings } from '../core/config.js';
import { connectDatabase, disconnectDatabase } from '../core/database.js';
import { initializeDatabase } from '../core/initialize-database.js';
import { academicFormat } from '../seeds/common.seed.js';
import { ExamFormatModel } from '../models/common.model.js';

try {
  await connectDatabase();
  const migrateLegacy = process.argv.includes('--legacy-attempts');
  await initializeDatabase({ migrateLegacy });
  if (migrateLegacy) console.log('Legacy attempt migration completed.');
  console.log(`Initialized database ${settings.mongodbDbName}: common, exams, attempts (learner sessions)`);
  const format = await ExamFormatModel.findOne({ code: academicFormat.code, version: academicFormat.version }).orFail();
  console.log(`Ready: ${format.code} v${format.version}, formatId=${format._id.toString()}`);
  console.log('Existing format versions and exam references are preserved.');
} catch (error) {
  console.error('Database initialization failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
