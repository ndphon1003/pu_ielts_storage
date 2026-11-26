import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PracticeService } from '../../core/services/practice.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { Attempt, bandScore } from '../../core/models/practice';
import { StatusBadge } from '../../shared/ui/badges';

@Component({
  selector: 'app-attempt-list',
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink, StatusBadge],
  template: `<div class="page-heading">
      <div>
        <span class="eyebrow">ONE RECORD PER SESSION</span>
        <h1>Learner sessions<span class="title-dot">.</span></h1>
        <p>Review learner details, saved answers and results for every exam link.</p>
      </div>
      <a class="btn btn-primary" routerLink="/teacher/exams">Export an exam link</a>
    </div>
    <div class="list-filters">
      <input
        aria-label="Search sessions"
        placeholder="Search by learner, email or exam…"
        [ngModel]="search()"
        (ngModelChange)="search.set($event)"
      /><select
        aria-label="Filter by status"
        [ngModel]="status()"
        (ngModelChange)="status.set($event)"
      >
        @for (item of statuses; track item.value) {
          <option [value]="item.value">{{ item.label }}</option>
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
    </div>
    <div class="card table-wrap">
      <table class="attempts-table">
        <thead>
          <tr>
            <th>Learner</th>
            <th>Exam</th>
            <th>Status</th>
            <th>Average band</th>
            <th>Created / submitted</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (attempt of filtered(); track attempt._id) {
            <tr>
              <td>
                <strong>{{ attempt.learner?.fullName || 'Invitation not started' }}</strong
                ><small class="session-email">{{ attempt.learner?.email }}</small
                ><small>{{ attempt.learner?.className }}</small>
              </td>
              <td>{{ title(attempt.examId) }}</td>
              <td>
                <app-status-badge [status]="attempt.revokedAt ? 'REVOKED' : attempt.status" />
              </td>
              <td>{{ score(attempt) == null ? '—' : (score(attempt) | number: '1.1-1') }}</td>
              <td>{{ attempt.submittedAt || attempt.invitedAt | date: 'MMM d, h:mm a' }}</td>
              <td>
                <div class="table-actions">
                  <a
                    class="btn btn-secondary btn-small"
                    [routerLink]="['/teacher/attempts', attempt._id]"
                    >View session</a
                  >
                  @if (!attempt.revokedAt) {
                    <button class="text-button danger-text" (click)="revoke(attempt)">
                      Revoke access
                    </button>
                  }
                </div>
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="6">No sessions found.</td>
            </tr>
          }
        </tbody>
      </table>
    </div>`,
})
export class AttemptList {
  data = inject(PracticeService);
  private feedback = inject(FeedbackService);
  private route = inject(ActivatedRoute);
  search = signal('');
  status = signal(this.route.snapshot.queryParamMap.get('status') ?? 'ALL');
  examFilter = signal(this.route.snapshot.queryParamMap.get('exam') ?? '');
  score = bandScore;
  statuses = [
    { value: 'ALL', label: 'All sessions' },
    { value: 'INVITED', label: 'Not started' },
    { value: 'IN_PROGRESS', label: 'In progress' },
    { value: 'SUBMITTED', label: 'Awaiting review' },
    { value: 'GRADED', label: 'Graded' },
    { value: 'REVOKED', label: 'Revoked' },
  ];
  filtered = computed(() =>
    this.data
      .attempts()
      .filter(
        (attempt) =>
          (this.status() === 'ALL' ||
            (attempt.revokedAt ? 'REVOKED' : attempt.status) === this.status()) &&
          (!this.examFilter() || attempt.examId === this.examFilter()) &&
          [
            this.title(attempt.examId),
            attempt.learner?.fullName,
            attempt.learner?.email,
            attempt.learner?.className,
          ]
            .join(' ')
            .toLowerCase()
            .includes(this.search().toLowerCase()),
      )
      .sort((a, b) => b.invitedAt.localeCompare(a.invitedAt)),
  );
  title(id: string) {
    return this.data.exams().find((e) => e._id === id)?.title ?? 'Practice exam';
  }
  async revoke(attempt: Attempt) {
    if (
      !(await this.feedback.confirm(
        'Revoke this session link?',
        'This stops learner access and preserves all saved answers and results.',
        'Revoke access',
        true,
      ))
    )
      return;
    try {
      await this.data.revokeInvitation(attempt._id);
      this.feedback.notify('Session access revoked.');
    } catch (error) {
      this.feedback.notify((error as Error).message, true);
    }
  }
}
