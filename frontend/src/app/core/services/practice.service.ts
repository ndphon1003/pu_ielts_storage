import { Injectable, PLATFORM_ID, Signal, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import {
  Answers,
  Attempt,
  Exam,
  Grading,
  User,
  emptyAnswers,
  emptyGrading,
  newId,
  examSkills,
  examSections,
} from '../models/practice';
import { examValidationError } from '../models/exam-validation';
import { DEMO_ATTEMPTS, DEMO_EXAMS, DEMO_USERS } from './mock-data';

/** Replace this provider with an HttpClient implementation when API endpoints are ready. */
export abstract class PracticeService {
  abstract readonly exams: Signal<Exam[]>;
  abstract readonly attempts: Signal<Attempt[]>;
  abstract readonly users: Signal<User[]>;
  abstract saveExam(exam: Exam): Promise<void>;
  abstract deleteExam(id: string): Promise<void>;
  abstract startAttempt(examId: string, studentId: string): Promise<Attempt>;
  abstract saveProgress(id: string, answers: Answers, elapsed: number): Promise<void>;
  abstract submitAttempt(id: string, answers: Answers, elapsed: number): Promise<void>;
  abstract saveGrading(id: string, grading: Grading, publish: boolean): Promise<void>;
  abstract saveUser(user: User): Promise<void>;
}

@Injectable()
export class MockPracticeService extends PracticeService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly storageKey = 'ielts-practice-v1';
  private state = this.read();
  readonly exams = signal<Exam[]>(this.state.exams);
  readonly attempts = signal<Attempt[]>(this.state.attempts);
  readonly users = signal<User[]>(this.state.users);
  private read(): { exams: Exam[]; attempts: Attempt[]; users: User[] } {
    if (this.browser)
      try {
        const saved = localStorage.getItem(this.storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (
            Array.isArray(parsed.exams) &&
            Array.isArray(parsed.attempts) &&
            Array.isArray(parsed.users)
          )
            return parsed;
        }
      } catch {
        /* Recover from unavailable or invalid local storage. */
      }
    return structuredClone({ exams: DEMO_EXAMS, attempts: DEMO_ATTEMPTS, users: DEMO_USERS });
  }
  private persist() {
    const next = { exams: this.exams(), attempts: this.attempts(), users: this.users() };
    try {
      if (this.browser) localStorage.setItem(this.storageKey, JSON.stringify(next));
      this.state = next;
    } catch {
      this.exams.set(this.state.exams);
      this.attempts.set(this.state.attempts);
      this.users.set(this.state.users);
      throw new Error(
        'Changes could not be saved in this browser. Check that storage is enabled and has free space, then try again.',
      );
    }
  }
  async saveExam(exam: Exam) {
    if (exam.status === 'PUBLISHED') {
      const error = examValidationError(exam);
      if (error) throw new Error(error);
    }
    const previous = this.exams().find((item) => item._id === exam._id);
    if (
      previous &&
      this.attempts().some((attempt) => attempt.examId === exam._id) &&
      JSON.stringify({ ...previous, status: exam.status }) !== JSON.stringify(exam)
    )
      throw new Error('Create a copy to edit an exam that already has student attempts.');
    this.exams.update((items) =>
      items.some((item) => item._id === exam._id)
        ? items.map((item) => (item._id === exam._id ? structuredClone(exam) : item))
        : [structuredClone(exam), ...items],
    );
    this.persist();
  }
  async deleteExam(id: string) {
    if (this.attempts().some((attempt) => attempt.examId === id))
      throw new Error('This exam has student attempts. Unpublish it to keep their history intact.');
    this.exams.update((items) => items.filter((item) => item._id !== id));
    this.persist();
  }
  async startAttempt(examId: string, studentId: string) {
    if (
      !this.users().some(
        (user) => user._id === studentId && user.role === 'STUDENT' && user.isActive,
      )
    )
      throw new Error('This student account is not active.');
    const existing = this.attempts().find(
      (item) =>
        item.examId === examId && item.studentId === studentId && item.status === 'IN_PROGRESS',
    );
    if (existing) return structuredClone(existing);
    if (!this.exams().some((item) => item._id === examId && item.status === 'PUBLISHED'))
      throw new Error('This exam is not available.');
    const now = new Date().toISOString();
    const item: Attempt = {
      _id: newId(),
      examId,
      studentId,
      status: 'IN_PROGRESS',
      answers: emptyAnswers(),
      grading: emptyGrading(),
      startedAt: now,
      lastSavedAt: now,
      submittedAt: null,
      elapsedSeconds: 0,
    };
    this.attempts.update((items) => [item, ...items]);
    this.persist();
    return structuredClone(item);
  }
  async saveProgress(id: string, answers: Answers, elapsed: number) {
    const old = this.attempts().find((item) => item._id === id);
    if (!old || old.status !== 'IN_PROGRESS')
      throw new Error('This attempt can no longer be edited.');
    this.attempts.update((items) =>
      items.map((item) =>
        item._id === id
          ? {
              ...item,
              answers: structuredClone(answers),
              elapsedSeconds: elapsed,
              lastSavedAt: new Date().toISOString(),
            }
          : item,
      ),
    );
    this.persist();
  }
  async submitAttempt(id: string, answers: Answers, elapsed: number) {
    await this.saveProgress(id, answers, elapsed);
    this.attempts.update((items) =>
      items.map((item) =>
        item._id === id
          ? { ...item, status: 'SUBMITTED', submittedAt: new Date().toISOString() }
          : item,
      ),
    );
    this.persist();
  }
  async saveGrading(id: string, grading: Grading, publish: boolean) {
    const attempt = this.attempts().find((item) => item._id === id);
    if (!attempt || attempt.status === 'IN_PROGRESS')
      throw new Error('Only submitted attempts can be graded.');
    if (!publish && attempt.grading.releasedAt)
      throw new Error('Use Publish result to share updates to a published result.');
    const exam = this.exams().find((exam) => exam._id === attempt.examId)!;
    for (const skill of examSkills(exam)) {
      const score = grading.skillScores[skill];
      if (
        score != null &&
        (!Number.isFinite(score) || score < 0 || score > 9 || (score * 2) % 1 !== 0)
      )
        throw new Error('Band scores must be 0–9 in steps of 0.5.');
      if (publish && score == null)
        throw new Error('Add a band score for every skill before publishing.');
    }
    for (const section of examSections(exam))
      for (const question of section.questions) {
        const points = grading.questionFeedback[question._id]?.score;
        if (
          points != null &&
          (!Number.isInteger(points) || points < 0 || points > question.numbers.length)
        )
          throw new Error(
            `Points for question ${question.numbers.join('–')} must be between 0 and ${question.numbers.length}.`,
          );
      }
    this.attempts.update((items) =>
      items.map((item) =>
        item._id === id
          ? {
              ...item,
              status: publish ? 'GRADED' : item.status,
              grading: {
                ...structuredClone(grading),
                gradedAt: new Date().toISOString(),
                releasedAt: publish ? new Date().toISOString() : item.grading.releasedAt,
              },
            }
          : item,
      ),
    );
    this.persist();
  }
  async saveUser(user: User) {
    this.users.update((items) => items.map((item) => (item._id === user._id ? { ...user } : item)));
    this.persist();
  }
}
