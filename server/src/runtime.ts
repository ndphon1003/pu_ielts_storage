import mongoose from 'mongoose';
import { settings } from './core/config.js';
import { connectDatabase, disconnectDatabase } from './core/database.js';
import { initializeDatabase } from './core/initialize-database.js';
import { handleApi } from './app.js';
import { jsonError } from './api/native-router.js';
import { validateStorage } from './api/media-storage.js';

let initialization: Promise<void> | undefined;
function ready() {
  if (!initialization) {
    initialization = (async()=>{
      if (Buffer.byteLength(settings.jwtSecret)<32) throw new Error('JWT_SECRET must contain at least 32 bytes');
      if (!settings.teacherUsername.trim()||!settings.teacherPassword) throw new Error('Configure teacher credentials');
      validateStorage();
      await connectDatabase();
      await initializeDatabase();
    })().catch(async error=>{
      await disconnectDatabase().catch(()=>undefined);
      initialization=undefined;
      throw error;
    });
  }
  return initialization;
}
export async function nextApi(request: Request) {
  try { await ready(); if(mongoose.connection.readyState!==1) return jsonError(503,'Database unavailable'); }
  catch(error) { console.error('Database initialization failed:',error instanceof Error?error.message:'Unknown error'); return jsonError(503,'Service unavailable'); }
  return handleApi(request);
}
