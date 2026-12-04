import { randomUUID } from 'node:crypto';
import { Schema } from 'mongoose';

export const skills = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'] as const;
export const answerTypes = ['TEXT', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'ESSAY', 'AUDIO'] as const;

export const documentOptions = {
  timestamps: true,
  strict: 'throw',
  optimisticConcurrency: true,
  autoCreate: false,
  autoIndex: false,
  bufferCommands: false,
} as const;

export const embeddedOptions = { _id: false, strict: 'throw' } as const;
export const stableId = () => ({ type: String, default: randomUUID, required: true, match: /^[a-zA-Z0-9_-]+$/ });
export const formatRef = () => ({ type: Schema.Types.ObjectId, ref: 'Common', required: true });
export const positiveInteger = () => ({
  type: Number,
  min: 1,
  validate: { validator: Number.isInteger, message: 'Must be an integer' },
});

export const contentSchema = new Schema({
  text: { type: String, default: '' },
  imageUrls: { type: [String], default: [] },
  audioUrls: { type: [String], default: [] },
}, embeddedOptions);

export const optionSchema = new Schema({
  id: { type: String, required: true, match: /^[a-zA-Z0-9_-]+$/ },
  label: { type: String, required: true },
  text: { type: String, default: '' },
}, embeddedOptions);

export const optionsField = () => ({
  type: [optionSchema],
  default: [],
  validate: {
    validator: (options: { id: string }[]) => new Set(options.map(option => option.id)).size === options.length,
    message: 'Option IDs must be unique',
  },
});
