import { CanDeactivateFn, Routes } from '@angular/router';
import { roleGuard } from './core/guards/auth.guard';
import { StudentLayout, TeacherLayout } from './layouts/dashboard-layout';

const leaveGuard: CanDeactivateFn<{ canLeave(): boolean | Promise<boolean> }> = (component) =>
  component.canLeave();
const dashboard = () => import('./features/dashboard/dashboard').then((module) => module.Dashboard);
const exams = () => import('./features/exams/exam-list').then((module) => module.ExamList);
const attempts = () =>
  import('./features/attempts/attempt-list').then((module) => module.AttemptList);
const detail = () =>
  import('./features/attempts/attempt-detail').then((module) => module.AttemptDetail);
const profile = () => import('./features/people/profile').then((module) => module.Profile);
const editor = () =>
  import('./features/exam-editor/exam-editor').then((module) => module.ExamEditor);
const workspace = () => import('./features/workspace/workspace').then((module) => module.Workspace);

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/landing/landing').then((module) => module.Landing),
    title: 'IELTS Practice · Grow with your teacher',
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login').then((module) => module.Login),
    title: 'Welcome back · IELTS Practice',
  },
  {
    path: 'student/attempt/:id',
    loadComponent: workspace,
    canActivate: [roleGuard],
    canDeactivate: [leaveGuard],
    data: { role: 'STUDENT' },
    title: 'Your practice · IELTS Practice',
  },
  {
    path: 'teacher/exams/:id/preview',
    loadComponent: workspace,
    canActivate: [roleGuard],
    canDeactivate: [leaveGuard],
    data: { role: 'TEACHER', preview: true },
    title: 'Exam preview · IELTS Practice',
  },
  {
    path: 'student',
    component: StudentLayout,
    canActivate: [roleGuard],
    canActivateChild: [roleGuard],
    data: { role: 'STUDENT' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: dashboard, title: 'Your overview · IELTS Practice' },
      { path: 'exams', loadComponent: exams, title: 'Practice exams · IELTS Practice' },
      { path: 'attempts', loadComponent: attempts, title: 'My learning journey · IELTS Practice' },
      { path: 'results/:id', loadComponent: detail, title: 'Your feedback · IELTS Practice' },
      { path: 'profile', loadComponent: profile, title: 'My profile · IELTS Practice' },
    ],
  },
  {
    path: 'teacher',
    component: TeacherLayout,
    canActivate: [roleGuard],
    canActivateChild: [roleGuard],
    data: { role: 'TEACHER' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: dashboard, title: 'Your classroom · IELTS Practice' },
      { path: 'exams', loadComponent: exams, title: 'Manage exams · IELTS Practice' },
      {
        path: 'exams/new',
        loadComponent: editor,
        canDeactivate: [leaveGuard],
        title: 'Create an exam · IELTS Practice',
      },
      {
        path: 'exams/:id/edit',
        loadComponent: editor,
        canDeactivate: [leaveGuard],
        title: 'Edit exam · IELTS Practice',
      },
      {
        path: 'students',
        loadComponent: () => import('./features/people/students').then((module) => module.Students),
        title: 'My students · IELTS Practice',
      },
      { path: 'attempts', loadComponent: attempts, title: 'Student attempts · IELTS Practice' },
      {
        path: 'attempts/:id',
        loadComponent: detail,
        canDeactivate: [leaveGuard],
        title: 'Review & feedback · IELTS Practice',
      },
      { path: 'profile', loadComponent: profile, title: 'My profile · IELTS Practice' },
    ],
  },
  {
    path: '**',
    loadComponent: () => import('./features/not-found').then((module) => module.NotFound),
    title: 'Page not found · IELTS Practice',
  },
];
