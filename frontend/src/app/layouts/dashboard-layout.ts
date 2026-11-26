import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { PracticeService } from '../core/services/practice.service';
import { Icon } from '../shared/ui/icon';

@Component({
  selector: 'app-teacher-layout',
  imports: [Icon, DatePipe, RouterLink, RouterLinkActive, RouterOutlet],
  template: `<div class="app-shell">
    @if (open()) {
      <button
        class="sidebar-backdrop"
        aria-label="Close navigation"
        (click)="open.set(false)"
      ></button>
    }
    <aside class="sidebar" [class.open]="open()">
      <a class="brand" routerLink="/teacher/dashboard"
        ><span class="brand-mark"><app-icon name="cap" /></span
        ><span>IELTS <b>Practice</b><small>YOUR TEACHING WORKSPACE</small></span></a
      ><span class="nav-caption">YOUR WORKSPACE</span>
      <nav aria-label="Main navigation">
        @for (item of links; track item.path) {
          <a [routerLink]="item.path" routerLinkActive="active" (click)="open.set(false)"
            ><app-icon [name]="item.icon" />{{ item.label }}
            @if (item.icon === 'attempts' && pending()) {
              <span class="nav-count">{{ pending() }}</span>
            }
          </a>
        }
      </nav>
      <div class="sidebar-bottom">
        <p class="muted">Create an exam. Export a private link. Review each learner session.</p>
        <button class="sidebar-signout" (click)="logout()">
          <app-icon name="logout" />Sign out
        </button>
      </div>
    </aside>
    <div class="app-main">
      <header class="topbar">
        <div class="topbar-left">
          <button
            class="icon-button mobile-menu"
            aria-label="Open navigation"
            (click)="open.set(true)"
          >
            <app-icon name="menu" /></button
          ><span class="breadcrumb">Teacher workspace</span>
        </div>
        <div class="topbar-right">
          <span class="today">{{ today | date: 'EEE, MMM d' }}</span
          ><span class="profile-label"
            ><strong>{{ auth.user()?.fullName }}</strong
            ><small>{{ auth.user()?.username }}</small></span
          >
        </div>
      </header>
      <main id="main-content" class="page-container"><router-outlet /></main>
      <footer class="app-footer">
        <span>IELTS Practice</span><span>Personal practice, thoughtful feedback.</span>
      </footer>
    </div>
  </div>`,
})
export class TeacherLayout {
  auth = inject(AuthService);
  private data = inject(PracticeService);
  private router = inject(Router);
  open = signal(false);
  today = new Date();
  links = [
    { path: '/teacher/dashboard', label: 'Overview', icon: 'dashboard' },
    { path: '/teacher/exams', label: 'Practice exams', icon: 'exams' },
    { path: '/teacher/attempts', label: 'Learner sessions', icon: 'attempts' },
  ];
  pending() {
    return this.data.attempts().filter((a) => a.status === 'SUBMITTED').length;
  }
  async logout() {
    if (await this.router.navigateByUrl('/login')) this.auth.logout();
  }
}
