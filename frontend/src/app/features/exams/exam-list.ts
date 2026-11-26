import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PracticeService } from '../../core/services/practice.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { Exam, examSkills } from '../../core/models/practice';
import { Icon } from '../../shared/ui/icon';
import { StatusBadge } from '../../shared/ui/badges';
import { EmptyState } from '../../shared/ui/empty-state';

@Component({
  selector: 'app-exam-list',
  imports: [FormsModule, RouterLink, DatePipe, TitleCasePipe, Icon, StatusBadge, EmptyState],
  template: `<div class="page-heading">
      <div>
        <span class="eyebrow">YOUR EXAM LIBRARY</span>
        <h1>Practice exams<span class="title-dot">.</span></h1>
        <p>Create an exam, then export a private link for each learner session.</p>
      </div>
      <a class="btn btn-primary" routerLink="/teacher/exams/new"
        ><app-icon name="plus" />Create exam</a
      >
    </div>
    @if (share(); as link) {
      <section class="card share-link-panel" aria-label="Exported exam link">
        <h2>{{ link.title }}</h2>
        <p>
          One link starts one learner session. Send this link to the learner. Export another link
          for another session.
        </p>
        <label class="field-label" for="examLink">Exam link</label
        ><input id="examLink" readonly [value]="link.url" (focus)="$any($event.target).select()" />
        <div class="table-actions">
          <button class="btn btn-primary" (click)="copyLink()">Copy link</button
          ><button class="btn btn-secondary" (click)="share.set(null)">Close</button>
        </div>
      </section>
    }
    <div class="filter-toolbar">
      <div class="tabs">
        @for (tab of statuses; track tab.value) {
          <button [class.active]="filter() === tab.value" (click)="filter.set(tab.value)">
            {{ tab.label }}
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
      <div class="card table-wrap">
        <table class="exam-table">
          <thead>
            <tr>
              <th>Exam title</th>
              <th>Skills</th>
              <th>Status</th>
              <th>Sessions</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (exam of filtered(); track exam._id) {
              <tr>
                <td>
                  <strong>{{ exam.title }}</strong>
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
                <td>{{ count(exam._id) }}</td>
                <td class="muted nowrap">{{ exam.createdAt | date: 'MMM d, yyyy' }}</td>
                <td>
                  <div class="table-actions">
                    <button
                      class="btn btn-primary btn-small"
                      [disabled]="exam.status !== 'PUBLISHED' || exporting() === exam._id"
                      (click)="exportLink(exam)"
                    >
                      Export link</button
                    ><a
                      class="icon-button"
                      [routerLink]="['/teacher/exams', exam._id, 'preview']"
                      aria-label="Preview exam"
                      ><app-icon name="eye" /></a
                    ><a
                      class="icon-button"
                      [routerLink]="['/teacher/exams', exam._id, 'edit']"
                      [attr.aria-label]="
                        exam.status === 'DRAFT' ? 'Edit exam' : 'Copy and edit exam'
                      "
                      ><app-icon name="writing" /></a
                    ><button
                      class="icon-button"
                      (click)="togglePublish(exam)"
                      [attr.aria-label]="
                        exam.status === 'PUBLISHED' ? 'Unpublish exam' : 'Publish exam'
                      "
                    >
                      <app-icon name="globe" /></button
                    ><button
                      class="icon-button danger-icon"
                      (click)="remove(exam)"
                      aria-label="Delete exam"
                    >
                      <app-icon name="trash" />
                    </button>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <app-empty-state title="No exams found" message="Create an exam or try another filter." />
    }`,
})
export class ExamList {
  data = inject(PracticeService);
  private feedback = inject(FeedbackService);
  filter = signal('ALL');
  search = signal('');
  exporting = signal<string | null>(null);
  share = signal<{ title: string; url: string } | null>(null);
  skills = examSkills;
  statuses = [
    { value: 'ALL', label: 'All exams' },
    { value: 'PUBLISHED', label: 'Published' },
    { value: 'DRAFT', label: 'Drafts' },
    { value: 'ARCHIVED', label: 'Unpublished' },
  ];
  filtered = computed(() =>
    this.data
      .exams()
      .filter(
        (e) =>
          e.title.toLowerCase().includes(this.search().toLowerCase()) &&
          (this.filter() === 'ALL' || e.status === this.filter()),
      ),
  );
  count(id: string) {
    return this.data.attempts().filter((a) => a.examId === id).length;
  }
  async exportLink(exam: Exam) {
    this.exporting.set(exam._id);
    try {
      const { token } = await this.data.createInvitation(exam._id);
      this.share.set({ title: exam.title, url: location.origin + '/join/' + token });
      await this.copyLink();
    } catch (error) {
      this.feedback.notify((error as Error).message, true);
    } finally {
      this.exporting.set(null);
    }
  }
  async copyLink() {
    if (!this.share()) return;
    try {
      await navigator.clipboard.writeText(this.share()!.url);
      this.feedback.notify('Exam link copied.');
    } catch {
      this.feedback.notify('Select the exam link above and copy it to share.');
    }
  }
  async togglePublish(exam: Exam) {
    const unpublish = exam.status === 'PUBLISHED';
    if (
      !(await this.feedback.confirm(
        unpublish ? 'Unpublish this exam?' : 'Publish this exam?',
        unpublish
          ? 'Unused invitation links will stop working. Started sessions and answers are preserved.'
          : 'You can export a private learner link after publishing.',
        unpublish ? 'Unpublish' : 'Publish exam',
      ))
    )
      return;
    try {
      await this.data.saveExam({ ...exam, status: unpublish ? 'ARCHIVED' : 'PUBLISHED' });
      this.feedback.notify(
        unpublish ? 'Exam unpublished.' : 'Exam published. You can now export a link.',
      );
    } catch (error) {
      this.feedback.notify((error as Error).message, true);
    }
  }
  async remove(exam: Exam) {
    if (
      !(await this.feedback.confirm(
        'Delete this exam?',
        exam.title + ' will be removed.',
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
