import mongoose from 'mongoose';
import { settings } from './config.js';

export async function connectDatabase(): Promise<void> {
  await mongoose.connect(settings.mongodbUri, {
    dbName: settings.mongodbDbName,
    serverSelectionTimeoutMS: 5000,
    autoCreate: false,
    autoIndex: false,
  });
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
