import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PracticeService } from '../../core/services/practice.service';
import { AuthService } from '../../core/services/auth.service';
import { Attempt, bandScore } from '../../core/models/practice';
import { Icon } from '../../shared/ui/icon';
import { StatusBadge } from '../../shared/ui/badges';
import { EmptyState } from '../../shared/ui/empty-state';
@Component({
  selector: 'app-attempt-list',
  imports: [FormsModule, DatePipe, DecimalPipe, RouterLink, Icon, StatusBadge, EmptyState],
  template: ` <div class="page-heading">
      <div>
        <span class="eyebrow">{{
          teacher ? 'TURN EFFORT INTO UNDERSTANDING' : 'EVERY ATTEMPT TELLS A STORY'
        }}</span>
        <h1>
          {{ teacher ? 'Student attempts' : 'My learning journey' }}<span class="title-dot">.</span>
        </h1>
        <p>
          {{
            teacher
              ? 'Review your students’ work and help them take the next step.'
              : 'Your practice, progress, and personal feedback — all in one place.'
          }}
        </p>
      </div>
      @if (!teacher) {
        <a class="btn btn-primary" routerLink="/student/exams"
          >Find a new challenge<app-icon name="arrow"
        /></a>
      }
    </div>
    <div class="history-summary">
      <span
        ><strong>{{ own().length }}</strong
        >total attempts</span
      ><span
        ><strong>{{ completed() }}</strong
        >submitted</span
      ><span
        ><strong>{{ reviewed() }}</strong
        >with feedback</span
      >
    </div>
    <div class="filter-toolbar">
      <div class="tabs">
        @for (tab of tabs; track tab.value) {
          <button [class.active]="status() === tab.value" (click)="status.set(tab.value)">
            {{ tab.label }}
          </button>
        }
      </div>
    </div>
    <div class="list-filters">
      <div class="input-icon search-field">
        <app-icon name="search" /><input
          aria-label="Search attempts"
          placeholder="Search by exam title…"
          [ngModel]="search()"
          (ngModelChange)="search.set($event)"
        />
      </div>
      @if (teacher) {
        <select
          aria-label="Filter by student"
          [ngModel]="student()"
          (ngModelChange)="student.set($event)"
        >
          <option value="">All students</option>
          @for (user of students(); track user._id) {
            <option [value]="user._id">{{ user.fullName }}</option>
          }</select
        ><select
          aria-label="Filter by exam"
          [ngModel]="examFilter()"
          (ngModelChange)="examFilter.set($event)"
        >
          <option value="">All exams</option>
          @for (exam of data.exams(); track exam._id) {
            <option [value]="exam._id">{{ exam.title }}</option>
          }
        </select>
      }
    </div>
    <div class="card table-wrap">
      <table class="attempts-table">
        <thead>
          <tr>
            @if (teacher) {
              <th>Student</th>
            }
            <th>Practice exam</th>
            <th>Status</th>
            <th>{{ teacher ? 'Average band' : 'Your band' }}</th>
            <th>Submitted</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (attempt of filtered(); track attempt._id) {
            <tr>
              @if (teacher) {
                <td>
                  <div class="person-cell">
                    <span class="avatar small">{{ name(attempt.studentId).slice(0, 1) }}</span
                    ><strong>{{ name(attempt.studentId) }}</strong>
                  </div>
                </td>
              }
              <td class="attempt-title">
                <strong>{{ title(attempt.examId) }}</strong
                ><small class="cell-subtitle"
                  >Started {{ attempt.startedAt | date: 'MMM d, yyyy' }}</small
                >
              </td>
              <td data-label="Status"><app-status-badge [status]="attempt.status" /></td>
              <td data-label="Average band">
                <span class="table-band">{{
                  visibleScore(attempt) !== null ? (visibleScore(attempt) | number: '1.1-1') : '—'
                }}</span>
              </td>
              <td data-label="Submitted" class="muted">
                {{
                  attempt.submittedAt
                    ? (attempt.submittedAt | date: 'MMM d, yyyy')
                    : 'Not submitted'
                }}
              </td>
              <td>
                <a
                  class="text-link nowrap"
                  [routerLink]="
                    teacher
                      ? ['/teacher/attempts', attempt._id]
                      : attempt.status === 'IN_PROGRESS'
                        ? ['/student/attempt', attempt._id]
                        : ['/student/results', attempt._id]
                  "
                  >{{
                    teacher
                      ? attempt.status === 'IN_PROGRESS'
                        ? 'View'
                        : 'Review'
                      : attempt.status === 'IN_PROGRESS'
                        ? 'Continue'
                        : attempt.grading.releasedAt
                          ? 'View result'
                          : 'View submission'
                  }}<app-icon name="arrow"
                /></a>
              </td>
            </tr>
          } @empty {
            <tr>
              <td [attr.colspan]="teacher ? 6 : 5">
                <app-empty-state
                  title="No attempts here yet"
                  message="Try a different filter, or start a practice exam."
                  icon="attempts"
                />
              </td>
            </tr>
          }
        </tbody>
      </table>
      <div class="table-footer">
        {{ filtered().length }} attempts<span>Your progress is worth keeping.</span>
      </div>
    </div>`,
})
export class AttemptList {
  data = inject(PracticeService);
  auth = inject(AuthService);
  private route = inject(ActivatedRoute);
  status = signal('ALL');
  search = signal('');
  student = signal(this.route.snapshot.queryParamMap.get('student') ?? '');
  examFilter = signal('');
  tabs = [
    { value: 'ALL', label: 'All attempts' },
    { value: 'IN_PROGRESS', label: 'In progress' },
    { value: 'SUBMITTED', label: 'Awaiting review' },
    { value: 'GRADED', label: 'Graded' },
  ];
  get teacher() {
    return this.auth.user()?.role === 'TEACHER';
  }
  own = computed(() =>
    this.data
      .attempts()
      .filter((attempt) => this.teacher || attempt.studentId === this.auth.user()?._id),
  );
  students = computed(() => this.data.users().filter((user) => user.role === 'STUDENT'));
  completed = computed(
    () => this.own().filter((attempt) => attempt.status !== 'IN_PROGRESS').length,
  );
  reviewed = computed(() => this.own().filter((attempt) => !!attempt.grading.releasedAt).length);
  filtered = computed(() =>
    this.own()
      .filter(
        (attempt) =>
          (this.status() === 'ALL' || attempt.status === this.status()) &&
          (!this.student() || attempt.studentId === this.student()) &&
          (!this.examFilter() || attempt.examId === this.examFilter()) &&
          this.title(attempt.examId).toLowerCase().includes(this.search().toLowerCase()),
      )
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
  );
  title(id: string) {
    return this.data.exams().find((exam) => exam._id === id)?.title ?? 'Practice exam';
  }
  name(id: string) {
    return this.data.users().find((user) => user._id === id)?.fullName ?? 'Student';
  }
  visibleScore(attempt: Attempt) {
    return this.teacher || attempt.grading.releasedAt ? bandScore(attempt) : null;
  }
}
