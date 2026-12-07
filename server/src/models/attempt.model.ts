import { Schema, model, type InferSchemaType } from 'mongoose';
import { documentOptions, embeddedOptions } from './shared.js';
import { ExamModel } from './exam.model.js';
import { QuestionFormatModel } from './common.model.js';
import { assertAnswerMapping, getExamQuestions } from './validation/answer-mapping.js';

export const answerSchema = new Schema({
  text: String,
  selectedOptionIds: { type: [String], default: undefined },
  audioUrl: String,
}, embeddedOptions);

answerSchema.pre('validate', function () {
  const valueCount = [this.text, this.selectedOptionIds, this.audioUrl].filter(value => value !== undefined && value !== null).length;
  if (valueCount !== 1) this.invalidate('answer', 'Provide exactly one of text, selectedOptionIds, or audioUrl');
  if (this.selectedOptionIds && new Set(this.selectedOptionIds).size !== this.selectedOptionIds.length) {
    this.invalidate('selectedOptionIds', 'Selected options must be distinct');
  }
});

const answerMap = () => ({ type: Map, of: answerSchema, default: () => new Map() });
const feedbackSchema = new Schema({
  comment: { type: String, default: '' },
  score: { type: Number, min: 0, default: null },
}, embeddedOptions);

const bandScore = () => ({ type: Number, min: 0, max: 9, default: null });

export const attemptSchema = new Schema({
  examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true, immutable: true },
  learner: { type: new Schema({
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: { type: String, default: '', trim: true, lowercase: true, maxlength: 254, validate: { validator: (value: string) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), message: 'Invalid learner email' } },
    phone: { type: String, default: '', maxlength: 40 },
    className: { type: String, default: '', maxlength: 120 },
  }, embeddedOptions), default: null },
  invitationTokenHash: { type: String, select: false, immutable: true },
  claimKeyHash: { type: String, select: false },
  accessTokenHash: { type: String, select: false },
  revokedAt: { type: Date, default: null },
  invitedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ['INVITED', 'IN_PROGRESS', 'SUBMITTED', 'GRADED'], default: 'INVITED', required: true },
  answers: {
    listening: answerMap(),
    reading: answerMap(),
    writing: answerMap(),
    speaking: answerMap(),
  },
  deadlineAt: { type: Date, default: null },
  timedOut: { type: Boolean, default: false },
  tabSwitchCount: { type: Number, default: 0, min: 0, max: 100000, validate: Number.isInteger },
  autoResult: { type: Schema.Types.Mixed, default: undefined },
  grading: {
    questionFeedback: { type: Map, of: feedbackSchema, default: () => new Map() },
    skillScores: {
      listening: bandScore(),
      reading: bandScore(),
      writing: bandScore(),
      speaking: bandScore(),
    },
    overallFeedback: { type: String, default: '' },
    gradedBy: { type: String, default: null },
    gradedAt: { type: Date, default: null },
    releasedAt: { type: Date, default: null },
  },
  startedAt: { type: Date, default: null },
  lastSavedAt: { type: Date, default: Date.now },
  submittedAt: { type: Date, default: null },
  elapsedSeconds: { type: Number, default: 0, min: 0, validate: { validator: Number.isInteger, message: 'Elapsed seconds must be an integer' } },
}, { ...documentOptions, collection: 'attempts', toJSON: { flattenMaps: true } });

attemptSchema.index({ examId: 1, createdAt: -1 });
attemptSchema.index({ 'learner.email': 1, createdAt: -1 });
attemptSchema.index({ status: 1, submittedAt: -1 });
attemptSchema.index({ invitationTokenHash: 1 }, { unique: true, partialFilterExpression: { invitationTokenHash: { $type: 'string' } } });
attemptSchema.index({ accessTokenHash: 1 }, { unique: true, partialFilterExpression: { accessTokenHash: { $type: 'string' } } });

attemptSchema.pre('validate', function () {
  if (this.status !== 'INVITED' && (!this.learner || !this.startedAt)) this.invalidate('learner', 'Started sessions require learner information and a start time');
  if (['SUBMITTED', 'GRADED'].includes(this.status) && !this.submittedAt) {
    this.invalidate('submittedAt', 'Submitted and graded attempts require submittedAt');
  }
  if (this.status === 'GRADED' && (!this.grading?.gradedAt || !this.grading.gradedBy)) {
    this.invalidate('grading', 'Graded attempts require gradedAt and gradedBy');
  }
  if (this.grading?.releasedAt && this.status !== 'GRADED') {
    this.invalidate('grading.releasedAt', 'Only graded attempts can release results');
  }
});

// Cross-document checks run on save; local schema validation can run offline.
attemptSchema.pre('save', async function () {
  const exam = await ExamModel.findById(this.examId);
  if (!exam) throw new Error('Attempt exam does not exist');
  if (this.isNew && exam.status !== 'PUBLISHED') {
    throw new Error('New sessions require a published exam');
  }

  const questions = getExamQuestions(exam);
  const formatIds = [...new Set(questions.flatMap(question => question.formatId ? [question.formatId] : []))];
  const formats = await QuestionFormatModel.find({ _id: { $in: formatIds } });
  assertAnswerMapping(questions, formats, this.answers, ['SUBMITTED', 'GRADED'].includes(this.status) && !this.timedOut);

  const questionIds = new Set(questions.map(question => question.id));
  for (const questionId of this.grading?.questionFeedback?.keys() ?? []) {
    if (!questionIds.has(questionId)) throw new Error(`Feedback references unknown question: ${questionId}`);
  }
  if (!this.isNew) {
    const stored = await AttemptModel.findById(this._id).select('status');
    if (stored) {
      if (['SUBMITTED', 'GRADED'].includes(stored.status) && this.isModified('answers')) throw new Error('Submitted answers cannot be edited');
      if (stored.status !== 'INVITED' && this.isModified('learner')) throw new Error('Learner information is fixed for this session');
      const order = ['INVITED', 'IN_PROGRESS', 'SUBMITTED', 'GRADED'];
      if (order.indexOf(this.status) < order.indexOf(stored.status)) throw new Error('Attempt status cannot move backwards');
    }
  }
  this.lastSavedAt = new Date();
});

export type Attempt = InferSchemaType<typeof attemptSchema>;
export const AttemptModel = model('Attempt', attemptSchema);
