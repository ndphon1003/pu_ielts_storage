import { AttemptModel } from '../models/attempt.model.js';
import { ExamModel } from '../models/exam.model.js';
import { getExamQuestions } from '../models/validation/answer-mapping.js';

type JsonObject = Record<string, unknown>;
const skills = ['listening', 'reading', 'writing', 'speaking'] as const;

function object(value: unknown, name: string): JsonObject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${name} must be an object`);
  return value as JsonObject;
}
function string(value: unknown, name: string, max: number): string {
  if (typeof value !== 'string' || value.length > max) throw new Error(`${name} must be a string of at most ${max} characters`);
  return value;
}

export function parseAttemptUpdate(value: unknown) {
  const body = object(value, 'request');
  if (Object.keys(body).some(key => !['answers', 'elapsedSeconds', 'tabSwitchCount'].includes(key))) throw new Error('Request contains unsupported fields');
  if (!Number.isInteger(body.elapsedSeconds) || Number(body.elapsedSeconds) < 0 || Number(body.elapsedSeconds) > 31_536_000) throw new Error('elapsedSeconds must be a non-negative integer');
  if (body.tabSwitchCount !== undefined && (!Number.isInteger(body.tabSwitchCount) || Number(body.tabSwitchCount) < 0 || Number(body.tabSwitchCount) > 100000)) throw new Error('tabSwitchCount must be a non-negative integer up to 100000');
  const inputAnswers = object(body.answers, 'answers');
  if (Object.keys(inputAnswers).some(key => !skills.includes(key as typeof skills[number]))) throw new Error('answers contains an invalid skill');
  const answers: Record<string, Record<string, unknown>> = {};
  for (const skill of skills) {
    const input = object(inputAnswers[skill] ?? {}, `answers.${skill}`);
    if (Object.keys(input).length > 200) throw new Error(`answers.${skill} contains too many answers`);
    answers[skill] = {};
    for (const [questionId, rawAnswer] of Object.entries(input)) {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(questionId)) throw new Error(`Invalid ${skill} question ID`);
      const answer = object(rawAnswer, `answers.${skill}.${questionId}`);
      if (Object.keys(answer).some(key => !['text', 'selectedOptionIds', 'audioUrl'].includes(key))) throw new Error(`Answer ${questionId} contains unsupported fields`);
      const present = ['text', 'selectedOptionIds', 'audioUrl'].filter(key => answer[key] !== undefined && answer[key] !== null);
      if (present.length !== 1) throw new Error(`Answer ${questionId} must contain exactly one value`);
      if (present[0] === 'text') answers[skill]![questionId] = { text: string(answer.text, `Answer ${questionId}.text`, 200_000) };
      if (present[0] === 'audioUrl') answers[skill]![questionId] = { audioUrl: string(answer.audioUrl, `Answer ${questionId}.audioUrl`, 2048) };
      if (present[0] === 'selectedOptionIds') {
        if (!Array.isArray(answer.selectedOptionIds) || answer.selectedOptionIds.length > 20 || answer.selectedOptionIds.some(item => typeof item !== 'string' || item.length > 128)) throw new Error(`Answer ${questionId}.selectedOptionIds is invalid`);
        answers[skill]![questionId] = { selectedOptionIds: answer.selectedOptionIds };
      }
    }
  }
  return { answers, elapsedSeconds: Number(body.elapsedSeconds), tabSwitchCount: body.tabSwitchCount === undefined ? undefined : Number(body.tabSwitchCount) };
}

export async function parseGrading(value: unknown, attempt: { examId: unknown; autoResult?: { points?: Record<string, { score: number }> } }, publish: boolean) {
  const body = object(value, 'request');
  if (Object.keys(body).some(key => !['grading', 'publish'].includes(key))) throw new Error('Request contains unsupported fields');
  if (typeof body.publish !== 'boolean') throw new Error('publish must be a boolean');
  const input = object(body.grading, 'grading');
  if (Object.keys(input).some(key => !['skillScores', 'questionFeedback', 'overallFeedback', 'releasedAt', 'gradedAt'].includes(key))) throw new Error('grading contains unsupported fields');
  const scoresInput = object(input.skillScores ?? {}, 'grading.skillScores');
  const skillScores: Record<string, number | null> = {};
  for (const skill of skills) {
    const score = scoresInput[skill];
    if (score == null) { skillScores[skill] = null; continue; }
    if (typeof score !== 'number' || score < 0 || score > 9 || !Number.isInteger(score * 2)) throw new Error('Band scores must be 0–9 in steps of 0.5');
    skillScores[skill] = score;
  }
  const exam = await ExamModel.findById(attempt.examId).orFail();
  const questions = getExamQuestions(exam);
  const references = new Map(questions.map(question => [question.id, question]));
  const feedbackInput = object(input.questionFeedback ?? {}, 'grading.questionFeedback');
  const questionFeedback: Record<string, { score: number | null; comment: string }> = {};
  for (const [questionId, rawFeedback] of Object.entries(feedbackInput)) {
    const reference = references.get(questionId);
    if (!reference) throw new Error(`Feedback references unknown question: ${questionId}`);
    const feedback = object(rawFeedback, `grading.questionFeedback.${questionId}`);
    if (Object.keys(feedback).some(key => !['score', 'comment'].includes(key))) throw new Error(`Feedback ${questionId} contains unsupported fields`);
    const score = feedback.score;
    const max = reference.answerSlots ?? 1;
    if (score != null && (!Number.isInteger(score) || Number(score) < 0 || Number(score) > max)) throw new Error(`Points for question ${questionId} must be between 0 and ${max}`);
    questionFeedback[questionId] = { score: score == null ? null : Number(score), comment: string(feedback.comment ?? '', `Feedback ${questionId}.comment`, 20_000) };
  }
  // The submitted automatic result is authoritative: preserve each awarded point
  // once, including zero, even if a client omits or changes its feedback score.
  const automatic = attempt.autoResult?.points ?? {};
  for (const [id, result] of Object.entries(automatic)) {
    const reference = references.get(id);
    if (!reference || (reference.skill !== 'reading' && reference.skill !== 'listening')) continue;
    const score = result.score;
    if (!Number.isInteger(score) || score < 0 || score > (reference.answerSlots ?? 1)) continue;
    questionFeedback[id] = { score, comment: questionFeedback[id]?.comment ?? '' };
  }
  if (publish) {
    const enabled = skills.filter(skill => exam[skill] != null);
    if (enabled.some(skill => skillScores[skill] == null)) throw new Error('Add a band score for every enabled skill before publishing');
  }
  return { skillScores, questionFeedback, overallFeedback: string(input.overallFeedback ?? '', 'grading.overallFeedback', 100_000) };
}

export function serializeAttempt(document: { toJSON(): unknown }, viewerRole: string) {
  const value = document.toJSON() as unknown as JsonObject;
  const grading = value.grading as JsonObject | undefined;
  const released = grading?.releasedAt != null;
  delete value.invitationTokenHash;
  delete value.claimKeyHash;
  delete value.accessTokenHash;
  // Correct answers are part of a completed attempt snapshot, never an active session.
  if (!['SUBMITTED', 'GRADED'].includes(String(value.status))) delete value.autoResult;
  if (viewerRole !== 'TEACHER' && !released) {
    value.grading = { questionFeedback: {}, skillScores: {}, overallFeedback: '', gradedAt: null, releasedAt: null };
  }
  return { ...value, _id: String(value._id), examId: String(value.examId) };
}

export { AttemptModel };
