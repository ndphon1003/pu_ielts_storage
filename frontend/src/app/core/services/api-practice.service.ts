import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { appConfigValues } from '../config/app-config';
import { Answers, Attempt, Exam, Grading } from '../models/practice';
import { PracticeService } from './practice.service';
import { SessionTokenService } from './session-token.service';

export function apiError(error: unknown, fallback: string): Error {
  const value = error as { error?: { error?: string } };
  return new Error(value.error?.error ?? fallback);
}
@Injectable()
export class ApiPracticeService extends PracticeService {
  private http = inject(HttpClient);
  private token = inject(SessionTokenService);
  private base = appConfigValues.apiBaseUrl;
  readonly exams = signal<Exam[]>([]);
  readonly attempts = signal<Attempt[]>([]);
  clear() {
    this.exams.set([]);
    this.attempts.set([]);
  }
  setGuestSession(exam: Exam, attempt: Attempt) {
    this.exams.update((items) => [exam, ...items.filter((item) => item._id !== exam._id)]);
    this.replaceAttempt(attempt);
  }
  async loadExams() {
    const result = await firstValueFrom(
      this.http.get<{ exams: Exam[] }>(this.base + '/exams', {
        headers: this.token.teacherHeaders(),
      }),
    );
    this.exams.set(result.exams);
  }
  async loadAttempts() {
    const result = await firstValueFrom(
      this.http.get<{ attempts: Attempt[] }>(this.base + '/attempts', {
        headers: this.token.teacherHeaders(),
      }),
    );
    this.attempts.set(result.attempts);
  }
  async saveExam(exam: Exam) {
    try {
      const headers = this.token.teacherHeaders();
      const result = await firstValueFrom(
        /^[a-f0-9]{24}$/.test(exam._id)
          ? this.http.put<{ exam: Exam }>(this.base + '/exams/' + exam._id, exam, { headers })
          : this.http.post<{ exam: Exam }>(this.base + '/exams', exam, { headers }),
      );
      this.exams.update((items) => [
        result.exam,
        ...items.filter((item) => item._id !== exam._id && item._id !== result.exam._id),
      ]);
    } catch (error) {
      throw apiError(error, 'Could not save the exam.');
    }
  }
  async deleteExam(id: string) {
    try {
      await firstValueFrom(
        this.http.delete(this.base + '/exams/' + id, { headers: this.token.teacherHeaders() }),
      );
      this.exams.update((items) => items.filter((item) => item._id !== id));
    } catch (error) {
      throw apiError(error, 'Could not delete the exam.');
    }
  }
  async createInvitation(examId: string) {
    try {
      const result = await firstValueFrom(
        this.http.post<{ token: string; attempt: Attempt }>(
          this.base + '/exams/' + examId + '/invitations',
          {},
          { headers: this.token.teacherHeaders() },
        ),
      );
      this.replaceAttempt(result.attempt);
      return result;
    } catch (error) {
      throw apiError(error, 'Could not export the exam link.');
    }
  }
  async revokeInvitation(id: string) {
    await this.updateAttempt(id, '/revoke', {}, true);
  }
  async saveProgress(id: string, answers: Answers, elapsedSeconds: number) {
    await this.updateAttempt(id, '/progress', { answers, elapsedSeconds }, false, 'PUT');
  }
  async submitAttempt(id: string, answers: Answers, elapsedSeconds: number) {
    await this.updateAttempt(id, '/submit', { answers, elapsedSeconds }, false);
  }
  async saveGrading(id: string, grading: Grading, publish: boolean) {
    await this.updateAttempt(id, '/grading', { grading, publish }, true, 'PUT');
  }
  private async updateAttempt(
    id: string,
    suffix: string,
    body: unknown,
    teacher: boolean,
    method = 'POST',
  ) {
    try {
      const headers = teacher ? this.token.teacherHeaders() : this.token.guestHeaders(id);
      const url = this.base + '/attempts/' + id + suffix;
      const result = await firstValueFrom(
        method === 'PUT'
          ? this.http.put<{ attempt: Attempt }>(url, body, { headers })
          : this.http.post<{ attempt: Attempt }>(url, body, { headers }),
      );
      this.replaceAttempt(result.attempt);
    } catch (error) {
      throw apiError(error, 'Could not update this session.');
    }
  }
  private replaceAttempt(attempt: Attempt) {
    this.attempts.update((items) => [attempt, ...items.filter((item) => item._id !== attempt._id)]);
  }
}
