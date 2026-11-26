import { effectiveQuestions } from './question-formats';

export type Role = 'TEACHER';
export type Skill = 'listening' | 'reading' | 'writing' | 'speaking';
export const SKILLS: Skill[] = ['listening', 'reading', 'writing', 'speaking'];
export type QuestionType = 'TEXT' | 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'ESSAY' | 'AUDIO';
export interface Teacher {
  _id: string;
  fullName: string;
  username?: string;
  role: Role;
}
export interface Content {
  text: string;
  imageUrls: string[];
  audioUrls: string[];
}
export interface Option {
  id: string;
  label: string;
  text: string;
}
export interface Question {
  _id: string;
  numbers: number[];
  content: Content;
  type: QuestionType;
  options: Option[];
  requiredSelections?: number;
  wordLimit?: number;
  preparationSeconds?: number;
  recordingLimitSeconds?: number;
}
export interface QuestionGroup {
  _id: string;
  type: QuestionType;
  instructions: string;
  content: Content;
  questions: Question[];
  formatCode?: string;
  formatVersion?: number;
  options?: Option[];
  layout?: 'LIST' | 'INLINE' | 'TABLE' | 'FLOW_CHART' | 'DIAGRAM';
  template?: string;
  wordLimit?: number;
  labelPositions?: { questionId: string; x: number; y: number }[];
}
export interface ListeningPart {
  _id: string;
  number: number;
  audioUrls: string[];
  questionGroups: QuestionGroup[];
}
export interface Passage {
  _id: string;
  number: number;
  title: string;
  content: Content;
  questionGroups: QuestionGroup[];
}
export interface Prompt {
  _id: string;
  content: Content;
  taskType?: string;
}
export interface Exam {
  _id: string;
  title: string;
  description: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  createdAt: string;
  cover: string;
  listening: {
    mediaMode: 'SHARED' | 'PER_PART';
    /** Audio or video URLs retained under this name for compatibility with existing exams. */
    audioUrls: string[];
    parts: ListeningPart[];
  } | null;
  reading: { passages: Passage[] } | null;
  writing: { task1: Prompt | null; task2: Prompt | null } | null;
  speaking: {
    part1: { topics: { title: string; questions: Prompt[] }[] };
    part2: { cueCard: (Prompt & { bulletPoints: string[] }) | null; followUpQuestions: Prompt[] };
    part3: { questions: Prompt[] };
  } | null;
}
export interface Answer {
  text?: string;
  selectedOptionIds?: string[];
  audioUrl?: string;
}
export type Answers = Record<Skill, Record<string, Answer>>;
export interface Grading {
  skillScores: Partial<Record<Skill, number | null>>;
  questionFeedback: Record<string, { score: number | null; comment: string }>;
  overallFeedback: string;
  releasedAt: string | null;
  gradedAt: string | null;
}
export interface Attempt {
  _id: string;
  examId: string;
  learner: Learner | null;
  status: 'INVITED' | 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED';
  invitedAt: string;
  revokedAt: string | null;
  answers: Answers;
  grading: Grading;
  startedAt: string | null;
  lastSavedAt: string;
  submittedAt: string | null;
  elapsedSeconds: number;
}
export interface Learner {
  fullName: string;
  email: string;
  phone: string;
  className: string;
}
export interface WorkspaceSection {
  id: string;
  skill: Skill;
  title: string;
  subtitle: string;
  content: Content;
  questions: Question[];
  groups: QuestionGroup[];
  minWords?: number;
  bulletPoints?: string[];
}
export const content = (
  text = '',
  imageUrls: string[] = [],
  audioUrls: string[] = [],
): Content => ({ text, imageUrls, audioUrls });
export const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const emptyAnswers = (): Answers => ({
  listening: {},
  reading: {},
  writing: {},
  speaking: {},
});
export const emptyGrading = (): Grading => ({
  skillScores: {},
  questionFeedback: {},
  overallFeedback: '',
  releasedAt: null,
  gradedAt: null,
});
export const examSkills = (exam: Exam): Skill[] => SKILLS.filter((skill) => !!exam[skill]);
export const bandScore = (attempt: Attempt): number | null => {
  const scores = Object.values(attempt.grading.skillScores).filter(
    (n): n is number => typeof n === 'number',
  );
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
};
export const hasAnswer = (answer?: Answer): boolean =>
  !!(answer?.text?.trim() || answer?.audioUrl || answer?.selectedOptionIds?.length);

export function examSections(exam: Exam): WorkspaceSection[] {
  const sections: WorkspaceSection[] = [];
  for (const part of exam.listening?.parts ?? [])
    sections.push({
      id: part._id,
      skill: 'listening',
      title: `Part ${part.number}`,
      subtitle: 'Listen carefully and answer the questions below.',
      content: content(
        '',
        [],
        (exam.listening!.mediaMode ??
          (exam.listening!.audioUrls.length ? 'SHARED' : 'PER_PART')) === 'SHARED'
          ? exam.listening!.audioUrls
          : part.audioUrls,
      ),
      groups: part.questionGroups,
      questions: part.questionGroups.flatMap(effectiveQuestions),
    });
  for (const passage of exam.reading?.passages ?? [])
    sections.push({
      id: passage._id,
      skill: 'reading',
      title: `Passage ${passage.number}`,
      subtitle: passage.title,
      content: passage.content,
      groups: passage.questionGroups,
      questions: passage.questionGroups.flatMap(effectiveQuestions),
    });
  for (const [index, task] of [exam.writing?.task1, exam.writing?.task2].entries())
    if (task)
      sections.push({
        id: task._id,
        skill: 'writing',
        title: `Task ${index + 1}`,
        subtitle: `Write at least ${index ? 250 : 150} words. Spend about ${index ? 40 : 20} minutes on this task.`,
        content: task.content,
        minWords: index ? 250 : 150,
        groups: [],
        questions: [{ ...task, numbers: [index + 1], type: 'ESSAY', options: [] }],
      });
  if (exam.speaking) {
    const audioQuestions = (prompts: Prompt[]): Question[] =>
      prompts.map((prompt, index) => ({
        ...prompt,
        numbers: [index + 1],
        type: 'AUDIO',
        options: [],
      }));
    const first = exam.speaking.part1.topics.flatMap((topic) => topic.questions);
    if (first.length)
      sections.push({
        id: 'speaking-part1',
        skill: 'speaking',
        title: 'Part 1',
        subtitle: 'Introduction & interview · 4–5 minutes',
        content: content(),
        groups: [],
        questions: audioQuestions(first),
      });
    const cue = exam.speaking.part2.cueCard;
    if (cue)
      sections.push({
        id: cue._id,
        skill: 'speaking',
        title: 'Part 2',
        subtitle: 'Prepare for 1 minute, then speak for up to 2 minutes.',
        content: cue.content,
        bulletPoints: cue.bulletPoints,
        groups: [],
        questions: audioQuestions([cue, ...exam.speaking.part2.followUpQuestions]).map(
          (question, index) =>
            index ? question : { ...question, preparationSeconds: 60, recordingLimitSeconds: 120 },
        ),
      });
    if (exam.speaking.part3.questions.length)
      sections.push({
        id: 'speaking-part3',
        skill: 'speaking',
        title: 'Part 3',
        subtitle: 'Discussion · 4–5 minutes',
        content: content(),
        groups: [],
        questions: audioQuestions(exam.speaking.part3.questions),
      });
  }
  return sections;
}
