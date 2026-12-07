import { Schema, model, type InferSchemaType } from 'mongoose';
import { contentSchema, documentOptions, embeddedOptions, formatRef, optionsField, positiveInteger, stableId } from './shared.js';
import { ExamFormatModel, QuestionFormatModel } from './common.model.js';
import { getExamQuestions } from './validation/answer-mapping.js';
import { assertQuestionLayout, writingTaskTypes } from './validation/question-layout.js';

export const questionSchema = new Schema({
  _id: stableId(),
  numbers: {
    type: [Number],
    required: true,
    validate: {
      validator: (values: number[]) => values.length > 0 && values.every(value => Number.isInteger(value) && value > 0) && new Set(values).size === values.length,
      message: 'Question numbers must be distinct positive integers',
    },
  },
  content: { type: contentSchema, default: () => ({}) },
  options: optionsField(),
  requiredSelections: positiveInteger(),
}, embeddedOptions);

export const questionGroupSchema = new Schema({
  _id: stableId(),
  formatId: formatRef(),
  instructions: { type: String, default: '' },
  content: { type: contentSchema, default: () => ({}) },
  options: optionsField(),
  questions: { type: [questionSchema], default: [] },
  layout: { type: String, enum: ['LIST', 'INLINE', 'TABLE', 'FLOW_CHART', 'DIAGRAM'], default: 'LIST' },
  template: { type: String, default: '' },
  wordLimit: positiveInteger(),
  labelPositions: { type: [new Schema({
    questionId: { type: String, required: true },
    x: { type: Number, required: true, min: 0, max: 100 },
    y: { type: Number, required: true, min: 0, max: 100 },
  }, embeddedOptions)], default: [] },
}, embeddedOptions);

const listeningPartSchema = new Schema({
  _id: stableId(),
  number: { ...positiveInteger(), required: true, max: 4 },
  audioUrls: { type: [String], default: [] },
  questionGroups: { type: [questionGroupSchema], default: [] },
}, embeddedOptions);

const passageSchema = new Schema({
  _id: stableId(),
  number: { ...positiveInteger(), required: true, max: 3 },
  title: { type: String, default: '' },
  content: { type: contentSchema, default: () => ({}) },
  questionGroups: { type: [questionGroupSchema], default: [] },
}, embeddedOptions);

export const promptSchema = new Schema({
  _id: stableId(),
  content: { type: contentSchema, default: () => ({}) },
}, embeddedOptions);

const writingPromptSchema = new Schema({
  _id: stableId(),
  content: { type: contentSchema, default: () => ({}) },
  taskType: { type: String, enum: [...writingTaskTypes.task1, ...writingTaskTypes.task2], default: 'OTHER' },
}, embeddedOptions);

const topicSchema = new Schema({
  title: { type: String, required: true },
  questions: { type: [promptSchema], default: [] },
}, embeddedOptions);

const cueCardSchema = new Schema({
  _id: stableId(),
  content: { type: contentSchema, default: () => ({}) },
  bulletPoints: { type: [String], default: [] },
}, embeddedOptions);

export const examSchema = new Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  cover: { type: String, enum: ['mountains', 'forest', 'writing', 'speaking', 'listening'], default: 'mountains' },
  formatId: formatRef(),
  durationMinutes: { type: Number, default: null, min: 1, max: 600, validate: { validator: (v: number | null) => v == null || Number.isInteger(v), message: 'Duration must be whole minutes' } },
  answerKey: { type: Schema.Types.Mixed, select: false, default: undefined },
  status: { type: String, enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'], default: 'DRAFT', required: true },
  listening: {
    type: new Schema({
      mediaMode: { type: String, enum: ['SHARED', 'PER_PART'] },
      audioUrls: { type: [String], default: [] },
      parts: { type: [listeningPartSchema], default: [] },
    }, embeddedOptions),
    default: null,
  },
  reading: {
    type: new Schema({ passages: { type: [passageSchema], default: [] } }, embeddedOptions),
    default: null,
  },
  writing: {
    type: new Schema({
      task1: { type: writingPromptSchema, default: null },
      task2: { type: writingPromptSchema, default: null },
    }, embeddedOptions),
    default: null,
  },
  speaking: {
    type: new Schema({
      part1: { topics: { type: [topicSchema], default: [] } },
      part2: {
        cueCard: { type: cueCardSchema, default: null },
        followUpQuestions: { type: [promptSchema], default: [] },
      },
      part3: { questions: { type: [promptSchema], default: [] } },
    }, embeddedOptions),
    default: null,
  },
}, { ...documentOptions, collection: 'exams' });

examSchema.index({ status: 1, createdAt: -1 });
examSchema.pre('validate', function () {
  const ids = new Set<string>();
  const recordId = (id: string) => {
    if (ids.has(id)) this.invalidate('questions', `Duplicate question ID: ${id}`);
    ids.add(id);
  };
  for (const sections of [this.listening?.parts, this.reading?.passages]) {
    const numbers = new Set<number>();
    const sectionNumbers = new Set<number>();
    for (const section of sections ?? []) {
      if (sectionNumbers.has(section.number)) this.invalidate('questions', 'Duplicate part/passage number');
      sectionNumbers.add(section.number);
      for (const group of section.questionGroups) {
        for (const question of group.questions) {
          recordId(question._id);
          for (const number of question.numbers) {
            if (numbers.has(number)) this.invalidate('questions', `Duplicate question number: ${number}`);
            numbers.add(number);
          }
        }
      }
    }
  }
  if (this.listening) {
    const mode = this.listening.mediaMode ?? (this.listening.audioUrls.length ? 'SHARED' : 'PER_PART');
    if (mode === 'SHARED' && this.listening.audioUrls.length > 1) this.invalidate('listening.audioUrls', 'Shared Listening media accepts one file');
    if (mode === 'PER_PART' && this.listening.parts.some(part => part.audioUrls.length > 1)) this.invalidate('listening.parts.audioUrls', 'Each Listening part accepts one media file');
  }
  for (const question of [this.writing?.task1, this.writing?.task2]) {
    if (question) recordId(question._id);
  }
  for (const topic of this.speaking?.part1?.topics ?? []) {
    for (const question of topic.questions) recordId(question._id);
  }
  if (this.speaking?.part2?.cueCard) recordId(this.speaking.part2.cueCard._id);
  for (const question of this.speaking?.part2?.followUpQuestions ?? []) recordId(question._id);
  for (const question of this.speaking?.part3?.questions ?? []) recordId(question._id);
});

export type Exam = InferSchemaType<typeof examSchema>;
examSchema.pre('save', async function () {
  if (!await ExamFormatModel.exists({ _id: this.formatId })) {
    throw new Error('formatId must reference an EXAM_FORMAT');
  }
  for (const skill of ['listening', 'reading'] as const) {
    const sections = skill === 'listening' ? this.listening?.parts : this.reading?.passages;
    const ids = [...new Set((sections ?? []).flatMap(section => section.questionGroups.map(group => group.formatId.toString())))];
    const formats = await QuestionFormatModel.find({ _id: { $in: ids } });
    if (formats.length !== ids.length || formats.some(format => !format.config.allowedSkills.some(allowed => allowed.toLowerCase() === skill))) {
      throw new Error(`Every ${skill} group must reference a compatible QUESTION_FORMAT`);
    }
    if (this.status === 'PUBLISHED') for (const section of sections ?? []) for (const group of section.questionGroups) {
      assertQuestionLayout(group, formats.find(format => format._id.equals(group.formatId))?.config.answerType);
    }
  }
  for (const task of ['task1', 'task2'] as const) {
    const type = this.writing?.[task]?.taskType;
    if (type && !(writingTaskTypes[task] as readonly string[]).includes(type)) throw new Error(`Invalid ${task} writing type`);
  }
  if (this.status === 'PUBLISHED' && getExamQuestions(this).length === 0) {
    throw new Error('A published exam requires at least one question or task');
  }
  if (!this.isNew) {
    const stored = await ExamModel.findById(this._id).select('status');
    if (stored && stored.status !== 'DRAFT') {
      if (['formatId', 'durationMinutes', 'answerKey', 'listening', 'reading', 'writing', 'speaking'].some(path => this.isModified(path))) {
        throw new Error('Published exam content is locked; copy it into a new exam to edit');
      }
      if (this.status === 'DRAFT') throw new Error('Published exams cannot return to draft');
    }
  }
});
export const ExamModel = model('Exam', examSchema);
