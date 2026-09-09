import { Component, input, output, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { PracticeService } from '../core/services/practice.service';
import { Role } from '../core/models/practice';
import { Icon } from '../shared/ui/icon';

@Component({
  selector: 'app-sidebar',
  imports: [Icon, RouterLink, RouterLinkActive],
  template: ` <a class="brand" routerLink="/"
      ><span class="brand-mark"><app-icon name="cap" /></span
      ><span>IELTS <b>Practice</b><small>A LITTLE BETTER, EVERY DAY</small></span></a
    >
    <span class="nav-caption">YOUR WORKSPACE</span>
    <nav aria-label="Main navigation">
      @for (item of links; track item.path) {
        <a [routerLink]="[base, item.path]" routerLinkActive="active" (click)="closed.emit()"
          ><app-icon [name]="item.icon" />{{ item.label }}
          @if (item.path === 'attempts' && role() === 'TEACHER' && pending()) {
            <span class="nav-count">{{ pending() }}</span>
          }
        </a>
      }
    </nav>
    <div class="sidebar-bottom">
      <div class="sidebar-note">
        <span class="note-spark"><app-icon name="sparkles" /></span
        ><strong>Progress, one day at a time.</strong>
        <p>A little practice today brings you closer to your goals.</p>
        <a [routerLink]="[base, 'exams']" (click)="closed.emit()"
          >{{ role() === 'TEACHER' ? 'Manage your exams' : 'Find your next practice'
          }}<app-icon name="arrow"
        /></a>
      </div>
      <button class="sidebar-signout" (click)="logout()"><app-icon name="logout" />Sign out</button
      ><span class="sidebar-footnote">Made for learning. Built for you.</span>
    </div>`,
})
export class Sidebar {
  role = input.required<Role>();
  closed = output();
  private auth = inject(AuthService);
  private router = inject(Router);
  private data = inject(PracticeService);
  get base() {
    return this.role() === 'TEACHER' ? '/teacher' : '/student';
  }
  get links() {
    return [
      { path: 'dashboard', label: 'Overview', icon: 'dashboard' },
      { path: 'exams', label: 'Practice exams', icon: 'exams' },
      ...(this.role() === 'TEACHER'
        ? [{ path: 'students', label: 'My students', icon: 'students' }]
        : []),
      {
        path: 'attempts',
        label: this.role() === 'TEACHER' ? 'Student attempts' : 'My attempts',
        icon: 'attempts',
      },
      { path: 'profile', label: 'My profile', icon: 'profile' },
    ];
  }
  pending() {
    return this.data.attempts().filter((attempt) => attempt.status === 'SUBMITTED').length;
  }
  async logout() {
    if (await this.router.navigateByUrl('/login')) this.auth.logout();
  }
}
@Component({
  selector: 'app-topbar',
  imports: [Icon, DatePipe, RouterLink],
  template: ` <div class="topbar-left">
      <button class="icon-button mobile-menu" aria-label="Open navigation" (click)="menu.emit()">
        <app-icon name="menu" /></button
      ><span class="breadcrumb"
        >Workspace <span>/</span> <strong>{{ pageTitle }}</strong></span
      >
    </div>
    <div class="topbar-right">
      <span class="today"><app-icon name="calendar" />{{ today | date: 'EEE, MMM d' }}</span>
      <div class="notification-wrapper">
        <button
          class="icon-button notification-button"
          aria-label="Notifications"
          [attr.aria-expanded]="notifications()"
          (click)="notifications.set(!notifications()); profile.set(false)"
        >
          <app-icon name="bell" /><i></i>
        </button>
        @if (notifications()) {
          <div class="dropdown notification-panel">
            <strong>Your updates</strong>
            @if (auth.user()?.role === 'TEACHER') {
              <p>Student submissions are ready for your feedback.</p>
            } @else {
              <p>Your teacher has shared new practice material. Every attempt is a step forward.</p>
            }
            <a
              [routerLink]="
                auth.user()?.role === 'TEACHER' ? '/teacher/attempts' : '/student/exams'
              "
              (click)="notifications.set(false)"
              >Take a look <app-icon name="arrow"
            /></a>
          </div>
        }
      </div>
      <span class="topbar-divider"></span>
      <div class="profile-wrapper">
        <button
          class="profile-button"
          [attr.aria-expanded]="profile()"
          (click)="profile.set(!profile()); notifications.set(false)"
        >
          <span class="avatar">{{ initials }}</span
          ><span class="profile-label"
            ><strong>{{ auth.user()?.fullName }}</strong
            ><small>{{
              auth.user()?.role === 'TEACHER' ? 'Your teaching space' : 'Student'
            }}</small></span
          ><app-icon name="down" />
        </button>
        @if (profile()) {
          <div class="dropdown">
            <a
              [routerLink]="
                auth.user()?.role === 'TEACHER' ? '/teacher/profile' : '/student/profile'
              "
              (click)="profile.set(false)"
              ><app-icon name="profile" />My profile</a
            ><button (click)="switchDemo()">
              <app-icon name="students" />Switch to
              {{ auth.user()?.role === 'TEACHER' ? 'student' : 'teacher' }} demo</button
            ><button (click)="logout()"><app-icon name="logout" />Sign out</button>
          </div>
        }
      </div>
    </div>`,
})
export class Topbar {
  menu = output();
  auth = inject(AuthService);
  private router = inject(Router);
  notifications = signal(false);
  profile = signal(false);
  today = new Date();
  get initials() {
    return this.auth
      .user()
      ?.fullName.split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('');
  }
  get pageTitle() {
    const route = this.router.url;
    return route.includes('/exams/new') || route.includes('/edit')
      ? 'Exam editor'
      : route.includes('/exams')
        ? 'Practice exams'
        : route.includes('/attempts')
          ? 'Attempts'
          : route.includes('/students')
            ? 'Students'
            : route.includes('/profile')
              ? 'Profile'
              : 'Overview';
  }
  async switchDemo() {
    const role = this.auth.user()?.role === 'TEACHER' ? 'STUDENT' : 'TEACHER';
    if (!(await this.router.navigateByUrl('/login'))) return;
    await this.auth.demo(role);
    this.profile.set(false);
    await this.router.navigateByUrl(this.auth.home());
  }
  async logout() {
    if (await this.router.navigateByUrl('/login')) this.auth.logout();
  }
}
@Component({
  selector: 'app-dashboard-layout',
  imports: [Sidebar, Topbar, RouterOutlet],
  template: `<div class="app-shell">
    @if (open()) {
      <button
        class="sidebar-backdrop"
        aria-label="Close navigation"
        (click)="open.set(false)"
      ></button>
    }
    <aside class="sidebar" [class.open]="open()">
      <app-sidebar [role]="role()" (closed)="open.set(false)" />
    </aside>
    <div class="app-main">
      <header class="topbar"><app-topbar (menu)="open.set(true)" /></header>
      <main id="main-content" class="page-container"><router-outlet /></main>
      <footer class="app-footer">
        <span>© 2026 IELTS Practice</span><span>Better practice. Brighter possibilities.</span>
      </footer>
    </div>
  </div>`,
})
export class DashboardLayout {
  role = input.required<Role>();
  open = signal(false);
}
@Component({
  selector: 'app-student-layout',
  imports: [DashboardLayout],
  template: '<app-dashboard-layout role="STUDENT" />',
})
export class StudentLayout {}
@Component({
  selector: 'app-teacher-layout',
  imports: [DashboardLayout],
  template: '<app-dashboard-layout role="TEACHER" />',
})
export class TeacherLayout {}
