import { ExamFormatModel, QuestionFormatModel, type QuestionFormatConfig } from '../models/common.model.js';

export const academicFormat = {
  code: 'IELTS_ACADEMIC',
  version: 2,
  name: 'IELTS Academic',
  config: {
    // Reference duration, not an exact audio length or an automatic deadline.
    listening: { partCount: 4, questionsPerPart: 10, questionCount: 40, approximateTimeSeconds: 1800 },
    reading: { passageCount: 3, questionCount: 40, timeLimitSeconds: 3600 },
    writing: {
      taskCount: 2,
      timeLimitSeconds: 3600,
      task1: { minWords: 150, suggestedTimeSeconds: 1200 },
      task2: { minWords: 250, suggestedTimeSeconds: 2400 },
    },
    speaking: {
      partCount: 3,
      suggestedMinSeconds: 660,
      suggestedMaxSeconds: 840,
      part1: { suggestedMinSeconds: 240, suggestedMaxSeconds: 300 },
      part2: {
        preparationSeconds: 60,
        speakingTimeLimitSeconds: 120,
        // Total part duration includes preparation, long turn, and follow-ups.
        suggestedMinSeconds: 180,
        suggestedMaxSeconds: 240,
      },
      part3: { suggestedMinSeconds: 240, suggestedMaxSeconds: 300 },
    },
  },
};

export const questionFormats: {
  code: string;
  version?: number;
  answerType: QuestionFormatConfig['answerType'];
  allowedSkills: QuestionFormatConfig['allowedSkills'];
  options?: { id: string; label: string }[];
}[] = [
  { code: 'SHORT_ANSWER', answerType: 'TEXT', allowedSkills: ['LISTENING', 'READING'] },
  { code: 'SINGLE_CHOICE', answerType: 'SINGLE_CHOICE', allowedSkills: ['LISTENING', 'READING'] },
  { code: 'MULTIPLE_CHOICE', answerType: 'MULTIPLE_CHOICE', allowedSkills: ['LISTENING', 'READING'] },
  { code: 'MATCHING', answerType: 'SINGLE_CHOICE', allowedSkills: ['LISTENING', 'READING'] },
  { code: 'MATCHING_HEADINGS', answerType: 'SINGLE_CHOICE', allowedSkills: ['READING'] },
  { code: 'MATCHING_INFORMATION', answerType: 'SINGLE_CHOICE', allowedSkills: ['READING'] },
  { code: 'MATCHING_FEATURES', answerType: 'SINGLE_CHOICE', allowedSkills: ['READING'] },
  { code: 'MATCHING_SENTENCE_ENDINGS', answerType: 'SINGLE_CHOICE', allowedSkills: ['READING'] },
  { code: 'FORM_COMPLETION', answerType: 'TEXT', allowedSkills: ['LISTENING'] },
  { code: 'NOTE_COMPLETION', answerType: 'TEXT', allowedSkills: ['LISTENING', 'READING'] },
  { code: 'TABLE_COMPLETION', answerType: 'TEXT', allowedSkills: ['LISTENING', 'READING'] },
  { code: 'FLOW_CHART_COMPLETION', answerType: 'TEXT', allowedSkills: ['LISTENING', 'READING'] },
  { code: 'SENTENCE_COMPLETION', answerType: 'TEXT', allowedSkills: ['LISTENING', 'READING'] },
  { code: 'SUMMARY_COMPLETION', version: 2, answerType: 'TEXT', allowedSkills: ['LISTENING', 'READING'] },
  { code: 'SUMMARY_COMPLETION_OPTIONS', version: 2, answerType: 'SINGLE_CHOICE', allowedSkills: ['LISTENING', 'READING'] },
  ...['NOTE', 'TABLE', 'FLOW_CHART'].map(kind => ({ code: `${kind}_COMPLETION_OPTIONS`, answerType: 'SINGLE_CHOICE' as const, allowedSkills: ['LISTENING', 'READING'] as ('LISTENING' | 'READING')[] })),
  { code: 'FORM_COMPLETION_OPTIONS', answerType: 'SINGLE_CHOICE', allowedSkills: ['LISTENING'] },
  { code: 'MAP_LABELING', answerType: 'SINGLE_CHOICE', allowedSkills: ['LISTENING'] },
  { code: 'MAP_LABELING_TEXT', answerType: 'TEXT', allowedSkills: ['LISTENING'] },
  { code: 'PLAN_LABELING', answerType: 'SINGLE_CHOICE', allowedSkills: ['LISTENING'] },
  { code: 'PLAN_LABELING_TEXT', answerType: 'TEXT', allowedSkills: ['LISTENING'] },
  { code: 'DIAGRAM_LABELING', answerType: 'TEXT', allowedSkills: ['LISTENING', 'READING'] },
  { code: 'DIAGRAM_LABELING_OPTIONS', answerType: 'SINGLE_CHOICE', allowedSkills: ['LISTENING', 'READING'] },
  { code: 'TRUE_FALSE_NOT_GIVEN', answerType: 'SINGLE_CHOICE', allowedSkills: ['READING'], options: [
    { id: 'true', label: 'TRUE' }, { id: 'false', label: 'FALSE' }, { id: 'not_given', label: 'NOT GIVEN' },
  ] },
  { code: 'YES_NO_NOT_GIVEN', answerType: 'SINGLE_CHOICE', allowedSkills: ['READING'], options: [
    { id: 'yes', label: 'YES' }, { id: 'no', label: 'NO' }, { id: 'not_given', label: 'NOT GIVEN' },
  ] },
];

export async function seedCommonFormats(): Promise<void> {
  // Insert-only: rerunning initialization never overwrites existing formats.
  if (!await ExamFormatModel.exists({ code: academicFormat.code, version: academicFormat.version })) {
    await ExamFormatModel.create(academicFormat);
  }
  for (const { code, version = 1, ...config } of questionFormats) {
    if (!await QuestionFormatModel.exists({ code, version })) {
      await QuestionFormatModel.create({ code, version, name: code.replaceAll('_', ' '), config });
    }
  }
}
