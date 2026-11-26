import { Signal } from '@angular/core';
import { Answers, Attempt, Exam, Grading } from '../models/practice';

export abstract class PracticeService {
  abstract readonly exams: Signal<Exam[]>;
  abstract readonly attempts: Signal<Attempt[]>;
  abstract clear(): void;
  abstract setGuestSession(exam: Exam, attempt: Attempt): void;
  abstract loadExams(): Promise<void>;
  abstract loadAttempts(): Promise<void>;
  abstract saveExam(exam: Exam): Promise<void>;
  abstract deleteExam(id: string): Promise<void>;
  abstract createInvitation(examId: string): Promise<{ token: string; attempt: Attempt }>;
  abstract revokeInvitation(id: string): Promise<void>;
  abstract saveProgress(id: string, answers: Answers, elapsed: number): Promise<void>;
  abstract submitAttempt(id: string, answers: Answers, elapsed: number): Promise<void>;
  abstract saveGrading(id: string, grading: Grading, publish: boolean): Promise<void>;
}
