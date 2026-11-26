import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SessionTokenService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly teacher = signal(this.readTeacher());
  private activeGuest: string | null = null;
  get() {
    return this.teacher();
  }
  private readTeacher(): string | null {
    if (!this.browser) return null;
    try {
      return sessionStorage.getItem('ielts-jwt') ?? localStorage.getItem('ielts-jwt');
    } catch {
      return null;
    }
  }
  set(token: string, remember: boolean) {
    this.clear();
    if (this.browser) (remember ? localStorage : sessionStorage).setItem('ielts-jwt', token);
    this.teacher.set(token);
  }
  clear() {
    this.teacher.set(null);
    if (this.browser) {
      localStorage.removeItem('ielts-jwt');
      sessionStorage.removeItem('ielts-jwt');
    }
  }
  useTeacher() {
    const wasGuest = this.activeGuest !== null;
    this.activeGuest = null;
    return wasGuest;
  }
  teacherHeaders() {
    return { Authorization: 'Bearer ' + (this.get() ?? '') };
  }
  guestToken(id: string): string | null {
    if (!this.browser) return null;
    try {
      return localStorage.getItem('ielts-session:' + id);
    } catch {
      return null;
    }
  }
  setGuestToken(id: string, token: string) {
    if (!this.browser) return;
    localStorage.setItem('ielts-session:' + id, token);
    this.activeGuest = id;
  }
  useGuest(id: string) {
    this.activeGuest = id;
  }
  guestHeaders(id: string) {
    return { Authorization: 'Bearer ' + (this.guestToken(id) ?? '') };
  }
  headers() {
    return this.activeGuest ? this.guestHeaders(this.activeGuest) : this.teacherHeaders();
  }
}
