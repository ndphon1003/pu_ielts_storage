import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { AsyncPipe, DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PracticeService } from '../../core/services/practice.service';
import { GuestSessionService } from '../../core/services/guest-session.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { MediaUrlPipe } from '../../core/services/media.service';
import {
  Grading,
  Question,
  Skill,
  bandScore,
  emptyGrading,
  examSections,
  examSkills,
} from '../../core/models/practice';
import { Icon } from '../../shared/ui/icon';
import { StatusBadge } from '../../shared/ui/badges';
import { EmptyState } from '../../shared/ui/empty-state';
import { AudioPlayer } from '../../shared/components/media-components';
import { QuestionGroupRenderer } from '../../shared/components/question-group-renderer';
@Component({
  selector: 'app-attempt-detail',
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
    DecimalPipe,
    TitleCasePipe,
    AsyncPipe,
    MediaUrlPipe,
    Icon,
    StatusBadge,
    EmptyState,
    AudioPlayer,
    QuestionGroupRenderer,
  ],
  template: ` @if (attempt(); as item) {
      <a class="back-link" [routerLink]="teacher ? '/teacher/attempts' : '/'"
        ><app-icon name="back" />Back to {{ teacher ? 'learner sessions' : 'home' }}</a
      >
      <div class="page-heading">
        <div>
          <span class="eyebrow">{{
            teacher
              ? 'YOUR FEEDBACK MAKES A DIFFERENCE'
              : released
                ? 'A CLEARER PICTURE OF YOUR PROGRESS'
                : 'ANOTHER STEP FORWARD'
          }}</span>
          <h1>
            {{
              teacher
                ? 'Review & feedback'
                : released
                  ? 'Your results & feedback'
                  : 'Your submission'
            }}<span class="title-dot">.</span>
          </h1>
          <p>{{ exam()?.title }}</p>
        </div>
        <app-status-badge [status]="item.status" />
      </div>
      @if (!teacher && !released) {
        <div class="submission-banner">
          <span class="stat-icon green"><app-icon name="check" /></span>
          <div>
            <h3>You've done your part. Well done!</h3>
            <p>Your teacher will review your answers and share personal feedback here.</p>
          </div>
        </div>
      }
      <div class="review-layout">
        <aside>
          <section class="card student-info">
            <span class="avatar large">{{ student()?.fullName?.slice(0, 1) }}</span>
            <h3>{{ student()?.fullName }}</h3>
            <p>{{ student()?.email }}</p>
            <p>{{ student()?.phone }}</p>
            <p>{{ student()?.className }}</p>
            <div class="info-divider"></div>
            <small>SUBMITTED ON</small
            ><strong>{{
              item.submittedAt
                ? (item.submittedAt | date: 'MMM d, yyyy · h:mm a')
                : 'Still in progress'
            }}</strong>
            @if (released) {
              <div class="result-band">
                <strong>{{ score() | number: '1.1-1' }}</strong
                ><span>average band</span>
              </div>
            }
          </section>
          <nav class="review-nav" aria-label="Review skills">
            @for (skill of skills(); track skill) {
              <button [class.active]="active() === skill" (click)="active.set(skill)">
                <app-icon [name]="skill" />{{ skill | titlecase }}
                @if (released) {
                  <strong>{{ item.grading.skillScores[skill] ?? '—' }}</strong>
                }
              </button>
            }
          </nav>
          @if (!teacher) {
            <button class="btn btn-secondary full-width" (click)="refresh()">
              Refresh feedback
            </button>
            <p class="muted">For another attempt, ask your teacher for a new exam link.</p>
          }
        </aside>
        <div class="review-content">
          @if (teacher && (item.status === 'IN_PROGRESS' || item.status === 'INVITED')) {
            <p class="info-note">
              {{
                item.status === 'INVITED'
                  ? 'This invitation has not been started.'
                  : 'This learner is still working.'
              }}
              Grading becomes available after submission.
            </p>
          }
          @if (canGrade || released) {
            <section class="card skill-grade">
              <div>
                <span class="eyebrow">{{ active() | titlecase }} FEEDBACK</span>
                <h2>{{ canGrade ? 'How did they do?' : 'Your teacher’s assessment' }}</h2>
              </div>
              @if (canGrade) {
                <label class="band-input"
                  >Band score<input
                    type="number"
                    min="0"
                    max="9"
                    step="0.5"
                    [ngModel]="grading.skillScores[active()]"
                    (ngModelChange)="grading.skillScores[active()] = $event; dirty = true"
                  /><span>/ 9</span></label
                >
              } @else {
                <span class="big-band"
                  >{{ item.grading.skillScores[active()] ?? '—' }}<small>/ 9</small></span
                >
              }
            </section>
          }
          @for (section of sections(); track section.id) {
            <div class="section-heading">
              <h2>{{ section.title }}</h2>
              <span class="muted">{{ section.questions.length }} responses</span>
            </div>
            @if (active() === 'writing') {
              <div class="prompt-box">
                <p>{{ section.content.text }}</p>
                @for (image of section.content.imageUrls; track image) {
                  <img
                    class="question-image"
                    [src]="image | mediaUrl | async"
                    alt="Writing task illustration"
                  />
                }
              </div>
            }
            @if (active() !== 'writing') {
              <details class="preview-section card">
                <summary>
                  View original {{ section.title }} material<app-icon name="down" />
                </summary>
                <p class="passage-text">{{ section.content.text }}</p>
                @if (section.bulletPoints) {
                  <ul>
                    @for (point of section.bulletPoints; track $index) {
                      <li>{{ point }}</li>
                    }
                  </ul>
                }
                @for (image of section.content.imageUrls; track image) {
                  <img
                    class="question-image"
                    [src]="image | mediaUrl | async"
                    alt="Original section material"
                  />
                }
                @for (audio of section.content.audioUrls; track audio) {
                  <app-audio-player [src]="audio" label="Original section recording" />
                }
                @for (group of section.groups; track group._id) {
                  <p>{{ group.instructions }}</p>
                  <p class="passage-text">{{ group.content.text }}</p>
                  @for (
                    image of group.layout === 'DIAGRAM'
                      ? group.content.imageUrls.slice(1)
                      : group.content.imageUrls;
                    track image
                  ) {
                    <img
                      class="question-image"
                      [src]="image | mediaUrl | async"
                      alt="Question group material"
                    />
                  }
                  @for (audio of group.content.audioUrls; track audio) {
                    <app-audio-player [src]="audio" label="Question group recording" />
                  }
                  <app-question-group
                    [group]="group"
                    [answers]="item.answers[active()]"
                    [readonly]="true"
                  />
                }
              </details>
            }
            @for (question of section.questions; track question._id) {
              <article class="card answer-review">
                <div class="answer-review-heading">
                  <span class="question-number">{{ question.numbers.join('–') }}</span>
                  <h3>
                    {{ question.type === 'ESSAY' ? 'Written response' : question.content.text }}
                  </h3>
                </div>
                @if (question.type !== 'ESSAY') {
                  @for (image of question.content.imageUrls; track image) {
                    <img
                      class="question-image"
                      [src]="image | mediaUrl | async"
                      alt="Original question"
                    />
                  }
                  @for (audio of question.content.audioUrls; track audio) {
                    <app-audio-player [src]="audio" label="Original question recording" />
                  }
                }
                <span class="eyebrow">{{ teacher ? 'STUDENT’S ANSWER' : 'YOUR ANSWER' }}</span>
                @if (item.answers[active()][question._id]?.audioUrl; as audio) {
                  <app-audio-player [src]="audio" label="Speaking response" />
                } @else {
                  <p class="submitted-answer" [class.unanswered]="!answerText(question)">
                    {{ answerText(question) || 'No answer submitted' }}
                  </p>
                }
                @if (canGrade) {
                  <div class="grading-fields">
                    @if (active() === 'listening' || active() === 'reading') {
                      <label
                        >Points<input
                          type="number"
                          min="0"
                          [max]="question.numbers.length"
                          [ngModel]="feedbackFor(question._id).score"
                          (ngModelChange)="feedbackFor(question._id).score = $event; dirty = true"
                      /></label>
                    }
                    <label class="feedback-input"
                      >Your feedback<textarea
                        rows="2"
                        [ngModel]="feedbackFor(question._id).comment"
                        (ngModelChange)="feedbackFor(question._id).comment = $event; dirty = true"
                        placeholder="What went well? What could they try next?"
                      ></textarea>
                    </label>
                  </div>
                } @else if (released && item.grading.questionFeedback[question._id]?.comment) {
                  <div class="teacher-feedback">
                    <app-icon name="writing" />
                    <p>{{ item.grading.questionFeedback[question._id].comment }}</p>
                  </div>
                }
              </article>
            }
          }
          @if (canGrade) {
            <section class="card overall-feedback">
              <h3>A note to your student</h3>
              <p>Help them understand their strengths and their next step.</p>
              <textarea
                rows="4"
                [(ngModel)]="grading.overallFeedback"
                (ngModelChange)="dirty = true"
                placeholder="Share your overall feedback…"
              ></textarea>
            </section>
            <div class="sticky-actions">
              <span
                ><app-icon name="lock" />{{
                  released
                    ? 'Publish to share your updated feedback.'
                    : 'Feedback stays private until you publish.'
                }}</span
              ><button
                class="btn btn-secondary"
                [disabled]="saving() || released"
                (click)="save(false)"
              >
                <app-icon name="save" />Save grading</button
              ><button class="btn btn-primary" [disabled]="saving()" (click)="save(true)">
                Publish result<app-icon name="arrow" />
              </button>
            </div>
          } @else if (released) {
            <section class="card overall-feedback">
              <span class="eyebrow">A NOTE FROM YOUR TEACHER</span>
              <h3>Keep moving forward.</h3>
              <p class="feedback-letter">
                {{ item.grading.overallFeedback || 'Your teacher has shared your scores above.' }}
              </p>
              <div class="teacher-signature">
                <span class="avatar small">SW</span
                ><strong>Sarah Wilson<small>Your IELTS teacher</small></strong>
              </div>
            </section>
          }
        </div>
      </div>
    } @else {
      <app-empty-state
        title="Attempt not found"
        message="This attempt is unavailable or belongs to another student."
      />
    }`,
})
export class AttemptDetail {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  data = inject(PracticeService);
  private guest = inject(GuestSessionService);
  private feedback = inject(FeedbackService);
  private id = this.route.snapshot.paramMap.get('id')!;
  active = signal<Skill>('listening');
  saving = signal(false);
  attempt = computed(() => this.data.attempts().find((attempt) => attempt._id === this.id));
  exam = computed(() => this.data.exams().find((exam) => exam._id === this.attempt()?.examId));
  student = computed(() => this.attempt()?.learner);
  skills = computed(() => (this.exam() ? examSkills(this.exam()!) : []));
  sections = computed(() =>
    this.exam()
      ? examSections(this.exam()!).filter((section) => section.skill === this.active())
      : [],
  );
  score = computed(() => (this.attempt() ? bandScore(this.attempt()!) : null));
  dirty = false;
  grading: Grading = structuredClone(this.attempt()?.grading ?? emptyGrading());
  constructor() {
    this.active.set(this.skills()[0] ?? 'listening');
  }
  get teacher() {
    return this.route.snapshot.pathFromRoot.some((route) => route.data['teacher']);
  }
  get canGrade() {
    return this.teacher && ['SUBMITTED', 'GRADED'].includes(this.attempt()?.status ?? '');
  }
  get released() {
    return !!this.attempt()?.grading.releasedAt;
  }
  feedbackFor(id: string) {
    return (this.grading.questionFeedback[id] ??= { score: null, comment: '' });
  }
  answerText(question: Question) {
    const answer = this.attempt()?.answers[this.active()][question._id];
    return (
      answer?.text ??
      answer?.selectedOptionIds
        ?.map((id) => {
          const option = question.options.find((option) => option.id === id);
          return option ? option.label + (option.text ? ' · ' + option.text : '') : id;
        })
        .join(', ') ??
      ''
    );
  }
  async save(publish: boolean) {
    if (
      this.skills().some((skill) => {
        const value = this.grading.skillScores[skill];
        return value != null && (!Number.isFinite(value) || value < 0 || value > 9);
      })
    ) {
      this.feedback.notify('Band scores must be between 0 and 9.', true);
      return;
    }
    if (publish && this.skills().some((skill) => this.grading.skillScores[skill] == null)) {
      this.feedback.notify('Add a band score for each skill before publishing.', true);
      return;
    }
    if (
      publish &&
      !(await this.feedback.confirm(
        'Share this feedback?',
        'Your student will be able to see their scores and all your comments.',
        'Publish result',
      ))
    )
      return;
    this.saving.set(true);
    try {
      await this.data.saveGrading(this.id, this.grading, publish);
      this.dirty = false;
      this.feedback.notify(
        publish
          ? 'Results published. Your student can now view your feedback.'
          : 'Grading saved. It is not visible to the student yet.',
      );
    } catch (error) {
      this.feedback.notify((error as Error).message, true);
    } finally {
      this.saving.set(false);
    }
  }
  canLeave() {
    return (
      !this.dirty ||
      this.feedback.confirm(
        'Leave without saving feedback?',
        'Your latest grading changes have not been saved.',
        'Leave without saving',
        true,
      )
    );
  }
  @HostListener('window:beforeunload', ['$event']) beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
  async refresh() {
    if (!(await this.guest.restore(this.id)))
      this.feedback.notify(
        'This session is unavailable. Open the original link in the same browser.',
        true,
      );
  }
}
