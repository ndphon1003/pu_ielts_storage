import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { PracticeService } from '../../core/services/practice.service';
import { AuthService } from '../../core/services/auth.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { Exam, SKILLS, examSkills } from '../../core/models/practice';
import { Icon } from '../../shared/ui/icon';
import { StatusBadge } from '../../shared/ui/badges';
import { ExamCard } from '../../shared/components/exam-card';
import { EmptyState } from '../../shared/ui/empty-state';

@Component({
  selector: 'app-exam-list',
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
    TitleCasePipe,
    Icon,
    StatusBadge,
    ExamCard,
    EmptyState,
  ],
  template: ` <div class="page-heading">
      <div>
        <span class="eyebrow">{{
          teacher ? 'THOUGHTFULLY CREATED, PERSONALLY GUIDED' : 'MAKE A LITTLE ROOM FOR PROGRESS'
        }}</span>
        <h1>Practice exams<span class="title-dot">.</span></h1>
        <p>
          {{
            teacher
              ? 'Create, organise, and share practice with your students.'
              : 'Choose your next challenge. Your teacher will guide you from there.'
          }}
        </p>
      </div>
      @if (teacher) {
        <a class="btn btn-primary" routerLink="/teacher/exams/new"
          ><app-icon name="plus" />Create exam</a
        >
      }
    </div>
    <div class="filter-toolbar">
      <div class="tabs">
        @for (tab of teacher ? statuses : skillTabs; track tab.value) {
          <button [class.active]="filter() === tab.value" (click)="filter.set(tab.value)">
            {{ tab.label }}
            @if (tab.value === 'ALL') {
              <span>{{ available().length }}</span>
            }
          </button>
        }
      </div>
      <div class="input-icon search-field">
        <app-icon name="search" /><input
          aria-label="Search exams"
          placeholder="Search exams…"
          [ngModel]="search()"
          (ngModelChange)="search.set($event)"
        />
      </div>
    </div>
    @if (filtered().length) {
      @if (teacher) {
        <div class="card table-wrap">
          <table class="exam-table">
            <thead>
              <tr>
                <th>Exam title</th>
                <th>Skills</th>
                <th>Status</th>
                <th>Students</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (exam of filtered(); track exam._id) {
                <tr>
                  <td>
                    <div class="table-exam-title">
                      <img [src]="'/images/' + exam.cover + '.svg'" alt="" />
                      <div>
                        <strong>{{ exam.title }}</strong
                        ><small>{{ count(exam._id) }} attempts</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div class="skill-list">
                      @for (skill of skills(exam); track skill) {
                        <span class="compact-skill" [attr.title]="skill | titlecase"
                          ><app-icon [name]="skill"
                        /></span>
                      }
                    </div>
                  </td>
                  <td><app-status-badge [status]="exam.status" /></td>
                  <td>{{ studentCount(exam._id) }}</td>
                  <td class="muted nowrap">{{ exam.createdAt | date: 'MMM d, yyyy' }}</td>
                  <td>
                    <div class="table-actions">
                      <a
                        class="icon-button"
                        [routerLink]="['/teacher/exams', exam._id, 'preview']"
                        aria-label="Preview exam"
                        title="Preview"
                        ><app-icon name="eye" /></a
                      ><a
                        class="icon-button"
                        [routerLink]="['/teacher/exams', exam._id, 'edit']"
                        [attr.aria-label]="
                          exam.status === 'DRAFT' ? 'Edit exam' : 'Copy and edit exam'
                        "
                        title="Edit or copy"
                        ><app-icon name="writing" /></a
                      ><button
                        class="icon-button"
                        (click)="togglePublish(exam)"
                        [attr.aria-label]="
                          exam.status === 'PUBLISHED' ? 'Unpublish exam' : 'Publish exam'
                        "
                        [title]="exam.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'"
                      >
                        <app-icon [name]="exam.status === 'PUBLISHED' ? 'lock' : 'globe'" /></button
                      ><button
                        class="icon-button danger-icon"
                        aria-label="Delete exam"
                        title="Delete"
                        (click)="remove(exam)"
                      >
                        <app-icon name="trash" />
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
          <div class="table-footer">
            Showing {{ filtered().length }} of {{ available().length }} exams<span
              >Made for your classroom</span
            >
          </div>
        </div>
      } @else {
        <div class="exam-grid">
          @for (exam of filtered(); track exam._id) {
            <app-exam-card [exam]="exam" [action]="action(exam)" (selected)="open(exam)" />
          }
        </div>
      }
    } @else {
      <app-empty-state
        title="No exams found"
        message="Try another search or choose a different filter."
      />
    }
    @if (!teacher) {
      <div class="gentle-note">
        <app-icon name="help" />
        <p>
          Take your time. Your progress is saved as you go, and your teacher reviews every
          submission personally.
        </p>
      </div>
    }`,
})
export class ExamList {
  data = inject(PracticeService);
  auth = inject(AuthService);
  private router = inject(Router);
  private feedback = inject(FeedbackService);
  filter = signal('ALL');
  search = signal('');
  skills = examSkills;
  statuses = [
    { value: 'ALL', label: 'All exams' },
    { value: 'PUBLISHED', label: 'Published' },
    { value: 'DRAFT', label: 'Drafts' },
    { value: 'ARCHIVED', label: 'Unpublished' },
  ];
  skillTabs = [
    { value: 'ALL', label: 'All skills' },
    ...SKILLS.map((skill) => ({ value: skill, label: skill[0].toUpperCase() + skill.slice(1) })),
  ];
  get teacher() {
    return this.auth.user()?.role === 'TEACHER';
  }
  available = computed(() =>
    this.data.exams().filter((exam) => this.teacher || exam.status === 'PUBLISHED'),
  );
  filtered = computed(() =>
    this.available().filter(
      (exam) =>
        exam.title.toLowerCase().includes(this.search().toLowerCase()) &&
        (this.filter() === 'ALL' ||
          (this.teacher
            ? exam.status === this.filter()
            : this.skills(exam).includes(this.filter() as (typeof SKILLS)[number]))),
    ),
  );
  count(id: string) {
    return this.data.attempts().filter((attempt) => attempt.examId === id).length;
  }
  studentCount(id: string) {
    return new Set(
      this.data
        .attempts()
        .filter((attempt) => attempt.examId === id)
        .map((attempt) => attempt.studentId),
    ).size;
  }
  latest(exam: Exam) {
    return this.data
      .attempts()
      .filter(
        (attempt) => attempt.examId === exam._id && attempt.studentId === this.auth.user()?._id,
      )
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  }
  action(exam: Exam) {
    const latest = this.latest(exam);
    return latest?.status === 'IN_PROGRESS'
      ? 'Continue'
      : latest?.grading.releasedAt
        ? 'View result'
        : latest?.status === 'SUBMITTED'
          ? 'View submission'
          : 'Start practice';
  }
  async open(exam: Exam) {
    const latest = this.latest(exam);
    if (latest && latest.status !== 'IN_PROGRESS') {
      await this.router.navigate(['/student/results', latest._id]);
      return;
    }
    try {
      const attempt = await this.data.startAttempt(exam._id, this.auth.user()!._id);
      await this.router.navigate(['/student/attempt', attempt._id]);
    } catch (error) {
      this.feedback.notify((error as Error).message, true);
    }
  }
  async togglePublish(exam: Exam) {
    const unpublish = exam.status === 'PUBLISHED';
    if (
      !(await this.feedback.confirm(
        unpublish ? 'Unpublish this exam?' : 'Publish this exam?',
        unpublish
          ? 'It will be hidden from the exam list. Existing student work will remain available.'
          : 'This exam will become available to every student in your classroom.',
        unpublish ? 'Unpublish' : 'Publish exam',
      ))
    )
      return;
    try {
      await this.data.saveExam({ ...exam, status: unpublish ? 'ARCHIVED' : 'PUBLISHED' });
      this.feedback.notify(
        unpublish
          ? 'Exam unpublished. Student history is preserved.'
          : 'Your exam is now available to students.',
      );
    } catch (error) {
      this.feedback.notify((error as Error).message, true);
    }
  }
  async remove(exam: Exam) {
    if (
      !(await this.feedback.confirm(
        'Delete this exam?',
        `“${exam.title}” will be permanently removed.`,
        'Delete exam',
        true,
      ))
    )
      return;
    try {
      await this.data.deleteExam(exam._id);
      this.feedback.notify('Exam deleted.');
    } catch (error) {
      this.feedback.notify((error as Error).message, true);
    }
  }
}
