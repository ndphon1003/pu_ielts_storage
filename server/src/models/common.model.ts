import { Schema, model, type InferSchemaType } from 'mongoose';
import { DEFAULT_THEME, THEME_IDS } from '../theme-registry.js';
import { answerTypes, documentOptions, embeddedOptions, optionsField, positiveInteger, skills } from './shared.js';

const writingTaskFormatSchema = new Schema({
  minWords: { ...positiveInteger(), required: true },
  suggestedTimeSeconds: { ...positiveInteger(), required: true },
}, embeddedOptions);

const suggestedDurationSchema = new Schema({
  suggestedMinSeconds: { ...positiveInteger(), required: true },
  suggestedMaxSeconds: { ...positiveInteger(), required: true },
}, embeddedOptions);

suggestedDurationSchema.pre('validate', function () {
  if (this.suggestedMinSeconds > this.suggestedMaxSeconds) {
    this.invalidate('suggestedMaxSeconds', 'Maximum duration must be at least the minimum');
  }
});

export const examFormatConfigSchema = new Schema({
  listening: {
    partCount: { ...positiveInteger(), required: true },
    questionsPerPart: { ...positiveInteger(), required: true },
    questionCount: positiveInteger(),
    approximateTimeSeconds: positiveInteger(),
  },
  reading: {
    passageCount: { ...positiveInteger(), required: true },
    questionCount: { ...positiveInteger(), required: true },
    timeLimitSeconds: { ...positiveInteger(), required: true },
  },
  writing: {
    taskCount: positiveInteger(),
    timeLimitSeconds: { ...positiveInteger(), required: true },
    task1: { type: writingTaskFormatSchema, required: true },
    task2: { type: writingTaskFormatSchema, required: true },
  },
  speaking: {
    partCount: { ...positiveInteger(), required: true },
    suggestedMinSeconds: positiveInteger(),
    suggestedMaxSeconds: positiveInteger(),
    part1: { type: suggestedDurationSchema, default: undefined },
    part2: {
      preparationSeconds: { ...positiveInteger(), required: true },
      speakingTimeLimitSeconds: { ...positiveInteger(), required: true },
      suggestedMinSeconds: positiveInteger(),
      suggestedMaxSeconds: positiveInteger(),
    },
    part3: { type: suggestedDurationSchema, default: undefined },
  },
}, embeddedOptions);

examFormatConfigSchema.pre('validate', function () {
  const listening = this.listening;
  if (listening?.questionCount != null && listening.questionCount !== listening.partCount * listening.questionsPerPart) {
    this.invalidate('listening.questionCount', 'Question count must equal part count times questions per part');
  }
  for (const [path, timing] of [['speaking', this.speaking], ['speaking.part2', this.speaking?.part2]] as const) {
    if (timing?.suggestedMinSeconds != null && timing.suggestedMaxSeconds != null && timing.suggestedMinSeconds > timing.suggestedMaxSeconds) {
      this.invalidate(`${path}.suggestedMaxSeconds`, 'Maximum duration must be at least the minimum');
    }
  }
});

export const questionFormatConfigSchema = new Schema({
  allowedSkills: {
    type: [{ type: String, enum: skills }],
    required: true,
    validate: { validator: (value: string[]) => value.length > 0, message: 'At least one skill is required' },
  },
  answerType: { type: String, enum: answerTypes, required: true },
  options: optionsField(),
  requiredSelections: positiveInteger(),
}, embeddedOptions);

export const commonSchema = new Schema({
  code: { type: String, required: true, trim: true, uppercase: true, immutable: true },
  version: { ...positiveInteger(), default: 1, required: true, immutable: true },
  name: { type: String, required: true, trim: true },
}, { ...documentOptions, collection: 'common', discriminatorKey: 'type' });

commonSchema.index({ type: 1, code: 1, version: 1 }, { unique: true });
commonSchema.pre('validate', function () {
  if (!['EXAM_FORMAT', 'QUESTION_FORMAT', 'SITE_SETTINGS'].includes(String(this.get('type')))) {
    this.invalidate('type', 'Use a registered Common discriminator');
  }
});
commonSchema.pre('save', function () {
  if (!this.isNew && this.isModified('config')) {
    throw new Error('Format config is immutable; create a new version instead');
  }
});

export const CommonModel = model('Common', commonSchema);
// Discriminators share the exact same collection but validate different configs.
const examFormatSchema = new Schema({
  config: { type: examFormatConfigSchema, required: true, immutable: true },
});

examFormatSchema.pre('validate', function () {
  // v1 stays readable/valid without inventing values that were never persisted.
  if (this.get('code') !== 'IELTS_ACADEMIC' || Number(this.get('version')) < 2) return;
  const requiredPaths = [
    'listening.questionCount', 'listening.approximateTimeSeconds',
    'writing.taskCount',
    'speaking.suggestedMinSeconds', 'speaking.suggestedMaxSeconds',
    'speaking.part1', 'speaking.part3',
    'speaking.part2.suggestedMinSeconds', 'speaking.part2.suggestedMaxSeconds',
  ];
  for (const path of requiredPaths) {
    if (this.get(`config.${path}`) == null) this.invalidate(`config.${path}`, 'Required for IELTS Academic v2 and later');
  }
});

export const ExamFormatModel = CommonModel.discriminator('ExamFormat', examFormatSchema, 'EXAM_FORMAT');
export const QuestionFormatModel = CommonModel.discriminator('QuestionFormat', new Schema({
  config: { type: questionFormatConfigSchema, required: true, immutable: true },
}), 'QUESTION_FORMAT');

export type ExamFormatConfig = InferSchemaType<typeof examFormatConfigSchema>;
export type QuestionFormatConfig = InferSchemaType<typeof questionFormatConfigSchema>;

// Mutable singleton settings are separate from immutable IELTS format configurations.
export const SiteSettingsModel = CommonModel.discriminator('SiteSettings', new Schema({
  theme: { type: String, enum: THEME_IDS, required: true, default: DEFAULT_THEME },
}), 'SITE_SETTINGS');
