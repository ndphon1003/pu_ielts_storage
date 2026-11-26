import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { appConfigValues } from '../config/app-config';
import { Attempt, Exam, Learner, Skill } from '../models/practice';
import { PracticeService } from './practice.service';
import { SessionTokenService } from './session-token.service';
import { apiError } from './api-practice.service';

export interface InvitationInfo {
  invitation: { id: string; claimed: boolean };
  exam: { title: string; description: string; skills: Skill[] };
}
@Injectable({ providedIn: 'root' })
export class GuestSessionService {
  private http = inject(HttpClient);
  private tokens = inject(SessionTokenService);
  private data = inject(PracticeService);
  private base = appConfigValues.apiBaseUrl;
  async invitation(token: string) {
    try {
      return await firstValueFrom(
        this.http.get<InvitationInfo>(this.base + '/invitations/' + token),
      );
    } catch (error) {
      throw apiError(error, 'This exam link is unavailable. Ask your teacher for a new link.');
    }
  }
  hasCredential(id: string) {
    return !!this.tokens.guestToken(id);
  }
  pending(token: string): { clientKey: string; learner: Learner } | null {
    try {
      return JSON.parse(localStorage.getItem('ielts-claim:' + token) ?? 'null');
    } catch {
      return null;
    }
  }
  async begin(token: string, learner: Learner) {
    let pending = this.pending(token);
    if (!pending) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const clientKey = btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
      pending = { clientKey, learner };
    }
    pending.learner = learner;
    try {
      localStorage.setItem('ielts-claim:' + token, JSON.stringify(pending));
    } catch {
      throw new Error('Enable browser storage before starting so your session can be resumed.');
    }
    try {
      const result = await firstValueFrom(
        this.http.post<{ accessToken: string; attempt: Attempt }>(
          this.base + '/invitations/' + token + '/start',
          pending,
        ),
      );
      this.tokens.setGuestToken(result.attempt._id, result.accessToken);
      await this.restore(result.attempt._id);
      return result.attempt;
    } catch (error) {
      throw apiError(error, 'Could not start this session. Please try again.');
    }
  }
  async restore(id: string) {
    if (!this.tokens.guestToken(id)) return false;
    try {
      const headers = this.tokens.guestHeaders(id);
      const { attempt } = await firstValueFrom(
        this.http.get<{ attempt: Attempt }>(this.base + '/attempts/' + id, { headers }),
      );
      const { exam } = await firstValueFrom(
        this.http.get<{ exam: Exam }>(this.base + '/exams/' + attempt.examId, { headers }),
      );
      this.tokens.useGuest(id);
      this.data.setGuestSession(exam, attempt);
      return true;
    } catch {
      return false;
    }
  }
}
