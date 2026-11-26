import { Exam, QuestionGroup, Skill, content, newId } from '../../core/models/practice';
import { questionFormat } from '../../core/models/question-formats';
const group = (): QuestionGroup => ({
  _id: newId(),
  type: 'TEXT',
  formatCode: 'SHORT_ANSWER',
  layout: 'LIST',
  options: [],
  instructions: 'Write NO MORE THAN TWO WORDS for each answer.',
  content: content(),
  questions: [{ _id: newId(), numbers: [1], type: 'TEXT', content: content(), options: [] }],
});
export function emptyExam(): Exam {
  return {
    _id: newId(),
    title: '',
    description: '',
    status: 'DRAFT',
    createdAt: new Date().toISOString(),
    cover: 'mountains',
    listening: null,
    reading: null,
    writing: null,
    speaking: null,
  };
}
export function enableSkill(exam: Exam, skill: Skill) {
  if (exam[skill]) return;
  if (skill === 'listening')
    exam.listening = {
      mediaMode: 'SHARED',
      audioUrls: [],
      parts: [1, 2, 3, 4].map((number) => ({
        _id: newId(),
        number,
        audioUrls: [],
        questionGroups: [group()],
      })),
    };
  if (skill === 'reading')
    exam.reading = {
      passages: [1, 2, 3].map((number) => ({
        _id: newId(),
        number,
        title: '',
        content: content(),
        questionGroups: [group()],
      })),
    };
  if (skill === 'writing')
    exam.writing = {
      task1: { _id: newId(), content: content() },
      task2: { _id: newId(), content: content() },
    };
  if (skill === 'speaking')
    exam.speaking = {
      part1: {
        topics: [{ title: 'Introduction', questions: [{ _id: newId(), content: content() }] }],
      },
      part2: {
        cueCard: {
          _id: newId(),
          content: content(),
          bulletPoints: ['Where it is', 'Why you chose it'],
        },
        followUpQuestions: [],
      },
      part3: { questions: [{ _id: newId(), content: content() }] },
    };
  renumber(exam);
}
export function renumber(exam: Exam) {
  for (const sections of [exam.listening?.parts, exam.reading?.passages]) {
    let number = 1;
    for (const section of sections ?? [])
      for (const item of section.questionGroups) {
        const remapped = new Map<number, number>();
        for (const question of item.questions) {
          const count = question.type === 'MULTIPLE_CHOICE' ? question.requiredSelections || 2 : 1;
          remapped.set(question.numbers[0], number);
          question.numbers = Array.from({ length: count }, () => number++);
        }
        if (item.template)
          item.template = item.template.replace(/\[(\d+)\]/g, (token, old) =>
            remapped.has(Number(old)) ? `[${remapped.get(Number(old))}]` : token,
          );
      }
  }
}
export const newGroup = group;

/** Text gaps and shared-choice gaps do not need individual prompts or choices. */
export function templateDriven(group: QuestionGroup): boolean {
  return (
    ['INLINE', 'TABLE', 'FLOW_CHART'].includes(group.layout ?? '') &&
    (group.type === 'TEXT' || !!questionFormat(group)?.sharedOptions)
  );
}

export function firstQuestionNumber(exam: Exam, group: QuestionGroup): number {
  for (const sections of [exam.listening?.parts, exam.reading?.passages]) {
    let number = 1;
    for (const section of sections ?? [])
      for (const item of section.questionGroups) {
        if (item._id === group._id) return number;
        for (const question of item.questions)
          number += question.type === 'MULTIPLE_CHOICE' ? question.requiredSelections || 2 : 1;
      }
  }
  return 1;
}

/**
 * A valid template can grow the group immediately. Only remove empty questions on blur,
 * so temporarily deleting text while typing cannot discard authored prompts or attachments.
 */
export function syncTemplateQuestions(
  exam: Exam,
  group: QuestionGroup,
  allowRemoval = false,
): 'synced' | 'invalid' | 'pending' | 'protected' {
  if (!templateDriven(group)) return 'invalid';
  const numbers = [...(group.template ?? '').matchAll(/\[(\d+)\]/g)]
    .map((match) => Number(match[1]))
    .sort((a, b) => a - b);
  const first = firstQuestionNumber(exam, group);
  if (
    !numbers.length ||
    numbers.length > 100 ||
    numbers.some((number, index) => number !== first + index)
  )
    return 'invalid';

  const existing = new Map(group.questions.map((question) => [question.numbers[0], question]));
  const removed = group.questions.filter((question) => !numbers.includes(question.numbers[0]));
  if (removed.length && !allowRemoval) return 'pending';
  if (
    removed.some(
      (question) =>
        question.content.text.trim() ||
        question.content.imageUrls.length ||
        question.content.audioUrls.length ||
        question.options.length,
    )
  )
    return 'protected';
  if (
    numbers.length === group.questions.length &&
    numbers.every((number, index) => group.questions[index].numbers[0] === number)
  )
    return 'synced';
  group.questions = numbers.map(
    (number) =>
      existing.get(number) ?? {
        _id: newId(),
        numbers: [number],
        type: group.type,
        content: content(),
        options: [],
      },
  );
  renumber(exam);
  return 'synced';
}
