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
  durationMinutes?: number | null;
  answerKey?: Record<string, string[]>;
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
  deadlineAt?: string | null;
  timedOut?: boolean;
  tabSwitchCount?: number;
  autoResult?: {
    skills: Partial<Record<'reading' | 'listening', { correct: number; total: number }>>;
    points: Record<string, { score: number; total: number; skill: string; correctAnswers?: string[] }>;
  };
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
