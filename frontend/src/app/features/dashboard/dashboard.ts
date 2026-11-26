import { Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PracticeService } from '../../core/services/practice.service';
import { AuthService } from '../../core/services/auth.service';
import { StatusBadge } from '../../shared/ui/badges';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, StatusBadge],
  template: `<div class="page-heading">
      <div>
        <span class="eyebrow">YOUR TEACHING WORKSPACE</span>
        <h1>Hello, {{ auth.user()?.fullName }}.</h1>
        <p>Upload exams, export a link for each learner, and review their sessions.</p>
      </div>
      <a class="btn btn-primary" routerLink="/teacher/exams/new">Create exam</a>
    </div>
    <div class="session-stats">
      <a class="card" routerLink="/teacher/exams"
        ><strong>{{ data.exams().length }}</strong
        ><span>practice exams</span></a
      ><a class="card" routerLink="/teacher/attempts"
        ><strong>{{ data.attempts().length }}</strong
        ><span>learner sessions</span></a
      ><a class="card" routerLink="/teacher/attempts" [queryParams]="{ status: 'SUBMITTED' }"
        ><strong>{{ pending() }}</strong
        ><span>awaiting review</span></a
      >
    </div>
    <section class="card table-wrap">
      <div class="section-heading">
        <h2>Recent sessions</h2>
        <a routerLink="/teacher/attempts">View all</a>
      </div>
      <table>
        <thead>
          <tr>
            <th>Learner</th>
            <th>Exam</th>
            <th>Status</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          @for (attempt of recent(); track attempt._id) {
            <tr>
              <td>
                <a [routerLink]="['/teacher/attempts', attempt._id]">{{
                  attempt.learner?.fullName || 'Invitation not started'
                }}</a>
              </td>
              <td>{{ title(attempt.examId) }}</td>
              <td>
                <app-status-badge [status]="attempt.revokedAt ? 'REVOKED' : attempt.status" />
              </td>
              <td>{{ attempt.invitedAt | date: 'MMM d, h:mm a' }}</td>
            </tr>
          } @empty {
            <tr>
              <td colspan="4">Export a link from a published exam to create the first session.</td>
            </tr>
          }
        </tbody>
      </table>
    </section>`,
})
export class Dashboard {
  data = inject(PracticeService);
  auth = inject(AuthService);
  recent = computed(() =>
    [...this.data.attempts()].sort((a, b) => b.invitedAt.localeCompare(a.invitedAt)).slice(0, 8),
  );
  pending = computed(() => this.data.attempts().filter((a) => a.status === 'SUBMITTED').length);
  title(id: string) {
    return this.data.exams().find((e) => e._id === id)?.title ?? 'Exam';
  }
}
