import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { PracticeService } from './practice.service';
import { Role } from '../models/practice';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly data = inject(PracticeService);
  private readonly userId = signal(this.restore());
  readonly user = computed(
    () => this.data.users().find((user) => user._id === this.userId() && user.isActive) ?? null,
  );
  readonly home = computed(() =>
    this.user()?.role === 'TEACHER' ? '/teacher/dashboard' : '/student/dashboard',
  );
  private restore(): string | null {
    if (!this.browser) return null;
    try {
      return sessionStorage.getItem('ielts-session') ?? localStorage.getItem('ielts-session');
    } catch {
      return null;
    }
  }
  async login(email: string, password: string, remember: boolean) {
    const user = this.data
      .users()
      .find((user) => user.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || !user.isActive || password !== 'Practice123!')
      throw new Error('Email or password is incorrect. Try one of the demo accounts below.');
    this.userId.set(user._id);
    if (this.browser) {
      this.clearStorage();
      (remember ? localStorage : sessionStorage).setItem('ielts-session', user._id);
    }
  }
  async demo(role: Role) {
    await this.login(
      role === 'TEACHER' ? 'teacher@ielts.test' : 'student@ielts.test',
      'Practice123!',
      false,
    );
  }
  logout() {
    this.userId.set(null);
    if (this.browser) this.clearStorage();
  }
  private clearStorage() {
    localStorage.removeItem('ielts-session');
    sessionStorage.removeItem('ielts-session');
  }
}
