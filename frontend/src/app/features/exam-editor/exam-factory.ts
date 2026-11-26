import { Exam, QuestionGroup, Skill, content, newId } from '../../core/models/practice';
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
