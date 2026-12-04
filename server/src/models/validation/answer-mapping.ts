import type { Exam } from '../exam.model.js';
import type { QuestionFormatConfig } from '../common.model.js';

type SkillKey = 'listening' | 'reading' | 'writing' | 'speaking';
type Option = { id: string };
type Answer = { text?: string | null; selectedOptionIds?: string[] | null; audioUrl?: string | null };
type Answers = Partial<Record<SkillKey, Map<string, Answer>>> | null | undefined;

interface QuestionReference {
  id: string;
  skill: SkillKey;
  formatId?: string;
  options?: Option[];
  requiredSelections?: number | null;
  answerSlots?: number;
  answerType?: 'ESSAY' | 'AUDIO';
}

export function getExamQuestions(exam: Exam): QuestionReference[] {
  const questions: QuestionReference[] = [];
  for (const skill of ['listening', 'reading'] as const) {
    const sections = skill === 'listening' ? exam.listening?.parts : exam.reading?.passages;
    for (const section of sections ?? []) {
      for (const group of section.questionGroups) {
        for (const question of group.questions) {
          questions.push({
            id: question._id,
            skill,
            formatId: group.formatId.toString(),
            options: question.options.length ? question.options : group.options,
            requiredSelections: question.requiredSelections,
            answerSlots: question.numbers.length,
          });
        }
      }
    }
  }
  for (const task of [exam.writing?.task1, exam.writing?.task2]) {
    if (task) questions.push({ id: task._id, skill: 'writing', answerType: 'ESSAY' });
  }
  const speakingPrompts: { _id: string }[] = [
    ...(exam.speaking?.part1?.topics.flatMap(topic => topic.questions) ?? []),
    ...(exam.speaking?.part2?.followUpQuestions ?? []),
    ...(exam.speaking?.part3?.questions ?? []),
  ];
  if (exam.speaking?.part2?.cueCard) speakingPrompts.push(exam.speaking.part2.cueCard);
  for (const prompt of speakingPrompts) questions.push({ id: prompt._id, skill: 'speaking', answerType: 'AUDIO' });
  return questions;
}

export function assertAnswerMapping(
  questions: QuestionReference[],
  formats: { _id: { toString(): string }; config: QuestionFormatConfig }[],
  answers: Answers,
  submitted: boolean,
): void {
  const questionsById = new Map(questions.map(question => [question.id, question]));
  const formatsById = new Map(formats.map(format => [format._id.toString(), format.config]));
  for (const skill of ['listening', 'reading', 'writing', 'speaking'] as const) {
    for (const [id, answer] of answers?.[skill] ?? []) {
      const question = questionsById.get(id);
      if (!question || question.skill !== skill) throw new Error(`Unknown ${skill} question: ${id}`);
      const format = question.formatId ? formatsById.get(question.formatId) : undefined;
      if (question.formatId && !format) throw new Error(`Question format does not exist: ${question.formatId}`);
      if (format && !format.allowedSkills.some(allowed => allowed.toLowerCase() === skill)) {
        throw new Error(`Format is not allowed for ${skill}`);
      }
      const answerType = question.answerType ?? format?.answerType;
      const fields = [answer.text, answer.selectedOptionIds, answer.audioUrl].filter(value => value != null);
      if (fields.length !== 1) throw new Error(`Question ${id} must have exactly one answer value`);
      if (answerType === 'TEXT' || answerType === 'ESSAY') {
        if (typeof answer.text !== 'string') throw new Error(`Question ${id} requires text`);
      } else if (answerType === 'AUDIO') {
        if (typeof answer.audioUrl !== 'string' || !answer.audioUrl.trim()) throw new Error(`Question ${id} requires an audio file`);
      } else if (answerType === 'SINGLE_CHOICE' || answerType === 'MULTIPLE_CHOICE') {
        if (!Array.isArray(answer.selectedOptionIds)) throw new Error(`Question ${id} requires selectedOptionIds`);
        const selected = answer.selectedOptionIds;
        const options = question.options?.length ? question.options : format?.options ?? [];
        if (selected.some(option => !options.some(allowed => allowed.id === option)) || new Set(selected).size !== selected.length) {
          throw new Error(`Question ${id} contains invalid or duplicate options`);
        }
        const count = answerType === 'SINGLE_CHOICE' ? 1 : question.requiredSelections ?? format?.requiredSelections ?? question.answerSlots;
        // Missing/empty answers are allowed; a non-empty submitted selection must be complete.
        if (count && (selected.length > count || (submitted && selected.length > 0 && selected.length !== count))) {
          throw new Error(`Question ${id} requires ${count} selections`);
        }
      } else {
        throw new Error(`Question ${id} has no supported answer format`);
      }
    }
  }
}
