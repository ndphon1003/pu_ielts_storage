import { Schema, model, type InferSchemaType } from 'mongoose';
import { documentOptions, embeddedOptions } from './shared.js';
import { ExamModel } from './exam.model.js';
import { QuestionFormatModel } from './common.model.js';
import { UserModel } from './user.model.js';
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
  studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  status: { type: String, enum: ['IN_PROGRESS', 'SUBMITTED', 'GRADED'], default: 'IN_PROGRESS', required: true },
  answers: {
    listening: answerMap(),
    reading: answerMap(),
    writing: answerMap(),
    speaking: answerMap(),
  },
  grading: {
    questionFeedback: { type: Map, of: feedbackSchema, default: () => new Map() },
    skillScores: {
      listening: bandScore(),
      reading: bandScore(),
      writing: bandScore(),
      speaking: bandScore(),
    },
    overallFeedback: { type: String, default: '' },
    gradedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    gradedAt: { type: Date, default: null },
    releasedAt: { type: Date, default: null },
  },
  startedAt: { type: Date, default: Date.now },
  lastSavedAt: { type: Date, default: Date.now },
  submittedAt: { type: Date, default: null },
}, { ...documentOptions, collection: 'attempts', toJSON: { flattenMaps: true } });

attemptSchema.index({ studentId: 1, createdAt: -1 });
attemptSchema.index({ examId: 1, studentId: 1, createdAt: -1 });
attemptSchema.index({ status: 1, submittedAt: -1 });

attemptSchema.pre('validate', function () {
  if (this.status !== 'IN_PROGRESS' && !this.submittedAt) {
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
  const [exam, student] = await Promise.all([
    ExamModel.findById(this.examId),
    UserModel.findById(this.studentId),
  ]);
  if (!exam) throw new Error('Attempt exam does not exist');
  if (!student || student.role !== 'STUDENT') throw new Error('Attempt student must reference a STUDENT user');
  if (this.isNew && (exam.status !== 'PUBLISHED' || !student.isActive)) {
    throw new Error('New attempts require a published exam and an active student');
  }

  const questions = getExamQuestions(exam);
  const formatIds = [...new Set(questions.flatMap(question => question.formatId ? [question.formatId] : []))];
  const formats = await QuestionFormatModel.find({ _id: { $in: formatIds } });
  assertAnswerMapping(questions, formats, this.answers, this.status !== 'IN_PROGRESS');

  const questionIds = new Set(questions.map(question => question.id));
  for (const questionId of this.grading?.questionFeedback?.keys() ?? []) {
    if (!questionIds.has(questionId)) throw new Error(`Feedback references unknown question: ${questionId}`);
  }
  if (this.grading?.gradedBy) {
    const teacher = await UserModel.findById(this.grading.gradedBy);
    if (!teacher || teacher.role !== 'TEACHER') throw new Error('gradedBy must reference a TEACHER user');
  }
  if (!this.isNew) {
    const stored = await AttemptModel.findById(this._id).select('status');
    if (stored) {
      if (stored.status !== 'IN_PROGRESS' && this.isModified('answers')) throw new Error('Submitted answers cannot be edited');
      const order = ['IN_PROGRESS', 'SUBMITTED', 'GRADED'];
      if (order.indexOf(this.status) < order.indexOf(stored.status)) throw new Error('Attempt status cannot move backwards');
    }
  }
  this.lastSavedAt = new Date();
});

export type Attempt = InferSchemaType<typeof attemptSchema>;
export const AttemptModel = model('Attempt', attemptSchema);
