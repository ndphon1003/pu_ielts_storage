import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PracticeService } from '../../core/services/practice.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { User } from '../../core/models/practice';
import { Icon } from '../../shared/ui/icon';
import { EmptyState } from '../../shared/ui/empty-state';
@Component({
  selector: 'app-students',
  imports: [FormsModule, RouterLink, DatePipe, Icon, EmptyState],
  template: `<div class="page-heading">
      <div>
        <span class="eyebrow">GROWING TOGETHER</span>
        <h1>My students<span class="title-dot">.</span></h1>
        <p>Different starting points. Shared possibilities.</p>
      </div>
      <span class="pill-label">{{ students().length }} students in your classroom</span>
    </div>
    <div class="classroom-banner">
      <app-icon name="students" />
      <div>
        <h2>Behind every score is a person.</h2>
        <p>Get to know their progress, celebrate their effort, and help them keep going.</p>
      </div>
    </div>
    <div class="section-heading">
      <h2>Your classroom</h2>
      <div class="input-icon search-field">
        <app-icon name="search" /><input
          aria-label="Search students"
          placeholder="Search students…"
          [ngModel]="search()"
          (ngModelChange)="search.set($event)"
        />
      </div>
    </div>
    <div class="card table-wrap">
      <table>
        <thead>
          <tr>
            <th>Student</th>
            <th>Target band</th>
            <th>Attempts</th>
            <th>Joined</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (user of filtered(); track user._id) {
            <tr>
              <td>
                <div class="person-cell">
                  <span class="avatar">{{ user.fullName.slice(0, 1) }}</span>
                  <div>
                    <strong>{{ user.fullName }}</strong
                    ><small>{{ user.email }}</small>
                  </div>
                </div>
              </td>
              <td>
                <span class="target-chip">{{ user.targetBand.toFixed(1) }}</span>
              </td>
              <td>{{ count(user._id) }}</td>
              <td class="muted">{{ user.joinedAt | date: 'MMM d, yyyy' }}</td>
              <td>
                <span
                  class="status-badge"
                  [class.published]="user.isActive"
                  [class.archived]="!user.isActive"
                  ><i></i>{{ user.isActive ? 'Active' : 'Inactive' }}</span
                >
              </td>
              <td>
                <div class="table-actions">
                  <a
                    class="text-link"
                    routerLink="/teacher/attempts"
                    [queryParams]="{ student: user._id }"
                    >View progress<app-icon name="arrow" /></a
                  ><button
                    class="icon-button"
                    [attr.aria-label]="user.isActive ? 'Deactivate student' : 'Activate student'"
                    (click)="toggle(user)"
                  >
                    <app-icon [name]="user.isActive ? 'lock' : 'check'" />
                  </button>
                </div>
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="6">
                <app-empty-state
                  title="No students found"
                  message="Try a different name or email address."
                  icon="students"
                />
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>`,
})
export class Students {
  data = inject(PracticeService);
  private feedback = inject(FeedbackService);
  search = signal('');
  students = computed(() => this.data.users().filter((user) => user.role === 'STUDENT'));
  filtered = computed(() =>
    this.students().filter((user) =>
      `${user.fullName} ${user.email}`.toLowerCase().includes(this.search().toLowerCase()),
    ),
  );
  count(id: string) {
    return this.data.attempts().filter((attempt) => attempt.studentId === id).length;
  }
  async toggle(user: User) {
    if (
      !(await this.feedback.confirm(
        user.isActive ? 'Deactivate this student?' : 'Reactivate this student?',
        'Their existing attempts and feedback will be preserved.',
        user.isActive ? 'Deactivate' : 'Reactivate',
      ))
    )
      return;
    try {
      await this.data.saveUser({ ...user, isActive: !user.isActive });
      this.feedback.notify('Student access updated.');
    } catch (error) {
      this.feedback.notify((error as Error).message, true);
    }
  }
}
