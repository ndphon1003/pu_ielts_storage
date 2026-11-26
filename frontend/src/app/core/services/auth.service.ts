import { Injectable, computed, inject, signal } from '@angular/core';
import { PracticeService } from './practice.service';
import { AuthApiService } from './auth-api.service';
import { Teacher } from '../models/practice';
import { SessionTokenService } from './session-token.service';
import { apiError } from './api-practice.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private data = inject(PracticeService);
  private api = inject(AuthApiService);
  private token = inject(SessionTokenService);
  readonly user = signal<Teacher | null>(null);
  readonly home = computed(() => '/teacher/dashboard');
  private loading?: Promise<boolean>;
  ensureSession(): Promise<boolean> {
    const wasGuest = this.token.useTeacher();
    if (this.user())
      return wasGuest
        ? Promise.all([this.data.loadExams(), this.data.loadAttempts()])
            .then(() => true)
            .catch(() => {
              this.logout();
              return false;
            })
        : Promise.resolve(true);
    return (this.loading ??= this.restore().finally(() => {
      this.loading = undefined;
    }));
  }
  private async restore() {
    if (!this.token.get()) return false;
    try {
      const result = await this.api.me(this.token.get()!);
      this.user.set(result.user);
      await Promise.all([this.data.loadExams(), this.data.loadAttempts()]);
      return true;
    } catch {
      this.logout();
      return false;
    }
  }
  async login(username: string, password: string, remember: boolean) {
    try {
      const result = await this.api.login(username.trim(), password);
      this.logout();
      this.token.set(result.accessToken, remember);
      this.token.useTeacher();
      this.user.set(result.user);
      await Promise.all([this.data.loadExams(), this.data.loadAttempts()]);
    } catch (error) {
      this.logout();
      throw apiError(error, 'Could not sign in. Check your credentials.');
    }
  }
  logout() {
    this.token.clear();
    this.token.useTeacher();
    this.user.set(null);
    this.data.clear();
  }
}
