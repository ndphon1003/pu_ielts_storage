import { Schema, model, type InferSchemaType } from 'mongoose';
import { documentOptions } from './shared.js';

export const userSchema = new Schema({
  fullName: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  // Authentication code must hash passwords before constructing this model.
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['TEACHER', 'STUDENT'], default: 'STUDENT', required: true },
  isActive: { type: Boolean, default: true },
}, { ...documentOptions, collection: 'users' });

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1 }, { unique: true, partialFilterExpression: { role: 'TEACHER' } });
userSchema.set('toJSON', {
  transform(_document, result) {
    const { passwordHash: _passwordHash, ...safe } = result;
    return safe;
  },
});

export type User = InferSchemaType<typeof userSchema>;
export const UserModel = model('User', userSchema);
