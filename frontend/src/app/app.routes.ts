import { CanDeactivateFn, Routes } from '@angular/router';
import { guestSessionGuard, roleGuard } from './core/guards/auth.guard';
import { TeacherLayout } from './layouts/dashboard-layout';

const leaveGuard: CanDeactivateFn<{ canLeave(): boolean | Promise<boolean> }> = (component) =>
  component.canLeave();
const workspace = () => import('./features/workspace/workspace').then((m) => m.Workspace);
const detail = () => import('./features/attempts/attempt-detail').then((m) => m.AttemptDetail);
const editor = () => import('./features/exam-editor/exam-editor').then((m) => m.ExamEditor);

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/landing/landing').then((m) => m.Landing),
    title: 'IELTS Practice',
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
    title: 'Teacher login',
  },
  {
    path: 'join/:token',
    loadComponent: () => import('./features/guest-entry').then((m) => m.GuestEntry),
    title: 'Start your exam',
  },
  {
    path: 'session-unavailable',
    loadComponent: () => import('./features/guest-entry').then((m) => m.SessionUnavailable),
    title: 'Session unavailable',
  },
  {
    path: 'session/:id/results',
    loadComponent: detail,
    canActivate: [guestSessionGuard],
    data: { result: true },
    title: 'Your submission',
  },
  {
    path: 'session/:id',
    loadComponent: workspace,
    canActivate: [guestSessionGuard],
    canDeactivate: [leaveGuard],
    title: 'Your exam session',
  },
  {
    path: 'teacher/exams/:id/preview',
    loadComponent: workspace,
    canActivate: [roleGuard],
    canDeactivate: [leaveGuard],
    data: { preview: true, teacher: true },
    title: 'Exam preview',
  },
  {
    path: 'teacher',
    component: TeacherLayout,
    canActivate: [roleGuard],
    canActivateChild: [roleGuard],
    data: { teacher: true },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
        title: 'Overview',
      },
      {
        path: 'exams',
        loadComponent: () => import('./features/exams/exam-list').then((m) => m.ExamList),
        title: 'Manage exams',
      },
      {
        path: 'exams/new',
        loadComponent: editor,
        canDeactivate: [leaveGuard],
        title: 'Create exam',
      },
      {
        path: 'exams/:id/edit',
        loadComponent: editor,
        canDeactivate: [leaveGuard],
        title: 'Edit exam',
      },
      {
        path: 'attempts',
        loadComponent: () => import('./features/attempts/attempt-list').then((m) => m.AttemptList),
        title: 'Learner sessions',
      },
      {
        path: 'attempts/:id',
        loadComponent: detail,
        canDeactivate: [leaveGuard],
        title: 'Review session',
      },
    ],
  },
  {
    path: '**',
    loadComponent: () => import('./features/not-found').then((m) => m.NotFound),
    title: 'Page not found',
  },
];
