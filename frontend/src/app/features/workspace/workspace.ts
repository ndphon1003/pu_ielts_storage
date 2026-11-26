import { RecordingState } from '../../core/services/recording-state.service';
import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { AsyncPipe, TitleCasePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PracticeService } from '../../core/services/practice.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { MediaUrlPipe } from '../../core/services/media.service';
import {
  Answer,
  emptyAnswers,
  examSections,
  examSkills,
  hasAnswer,
} from '../../core/models/practice';
import { Icon } from '../../shared/ui/icon';
import { EmptyState } from '../../shared/ui/empty-state';
import { AudioPlayer } from '../../shared/components/media-components';
import { QuestionRenderer } from '../../shared/components/question-renderer';
import { QuestionGroupRenderer } from '../../shared/components/question-group-renderer';
import { QuestionNavigation } from '../../shared/components/question-navigation';
import { ExamTimer } from '../../shared/components/exam-timer';
@Component({
  selector: 'app-workspace',
  imports: [
    RouterLink,
    AsyncPipe,
    TitleCasePipe,
    MediaUrlPipe,
    Icon,
    EmptyState,
    AudioPlayer,
    QuestionRenderer,
    QuestionGroupRenderer,
    QuestionNavigation,
    ExamTimer,
  ],
  template: ` @if (exam(); as exam) {
      <div class="focus-layout">
        <header class="focus-header">
          <div>
            <a class="back-link" [routerLink]="preview ? '/teacher/exams' : '/'"
              ><app-icon name="back" /><span>{{
                preview ? 'Back to exams' : 'Back to home'
              }}</span></a
            ><span class="focus-divider"></span
            ><a class="focus-brand" routerLink="/"><app-icon name="cap" /></a
            ><strong>{{ exam.title }}</strong>
            @if (preview) {
              <span class="status-badge draft">Preview</span>
            }
          </div>
          <div>
            <span class="save-status"
              ><app-icon [name]="saving() ? 'clock' : dirty() ? 'writing' : 'check'" />{{
                saving()
                  ? 'Saving…'
                  : dirty()
                    ? 'Unsaved changes'
                    : preview
                      ? 'Preview mode'
                      : 'All changes saved'
              }}</span
            ><app-exam-timer [seconds]="elapsed()" /><button
              class="icon-button mobile-menu"
              aria-label="Toggle exam navigation"
              (click)="navOpen.set(!navOpen())"
            >
              <app-icon name="menu" />
            </button>
          </div>
        </header>
        <div class="focus-body">
          <aside class="focus-sidebar" [class.open]="navOpen()">
            <span class="nav-caption">YOUR PRACTICE</span
            ><app-question-navigation
              [sections]="sections()"
              [skills]="skills()"
              [active]="active()"
              [answers]="answers()"
              (selected)="go($event)"
            />
            <div class="workspace-progress">
              <div>
                <strong>Your progress</strong><span>{{ answered() }}/{{ total() }}</span>
              </div>
              <div class="mini-bar">
                <span [style.width.%]="total() ? (answered() / total()) * 100 : 0"></span>
              </div>
              <p>One question at a time.<br />You're doing great.</p>
            </div>
          </aside>
          <main id="main-content" class="workspace-main">
            @if (current(); as section) {
              <div class="workspace-heading">
                <div>
                  <span class="eyebrow">{{ section.skill | titlecase }} PRACTICE</span>
                  <h1>
                    {{ section.skill | titlecase }} <span class="muted">/</span> {{ section.title }}
                  </h1>
                  <p>{{ section.subtitle }}</p>
                </div>
                <span [class]="'workspace-skill-icon ' + section.skill"
                  ><app-icon [name]="section.skill"
                /></span>
              </div>
              <div [class.reading-workspace]="section.skill === 'reading'">
                @if (section.skill === 'reading') {
                  <article class="reading-passage card">
                    <span class="eyebrow">READING PASSAGE</span>
                    <h2>{{ section.subtitle }}</h2>
                    <div class="passage-text">{{ section.content.text }}</div>
                    @for (image of section.content.imageUrls; track image) {
                      <img
                        class="question-image"
                        [src]="image | mediaUrl | async"
                        alt="Reading passage"
                      />
                    }
                  </article>
                }
                <div class="workspace-questions">
                  @if (section.skill === 'listening') {
                    <app-audio-player
                      [src]="section.content.audioUrls[0] || ''"
                      [label]="'Recording · ' + section.title"
                    />
                  }
                  @if (
                    section.skill === 'writing' ||
                    (section.skill === 'speaking' && section.bulletPoints)
                  ) {
                    <section class="prompt-box">
                      <span class="eyebrow">{{
                        section.skill === 'writing' ? 'YOUR TASK' : 'YOUR CUE CARD'
                      }}</span>
                      <p>{{ section.content.text }}</p>
                      @if (section.bulletPoints) {
                        <p><strong>You should say:</strong></p>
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
                          alt="Task illustration"
                        />
                      }
                    </section>
                  }
                  @if (section.groups.length) {
                    @for (group of section.groups; track group._id) {
                      <section class="question-group">
                        <div class="group-instructions">
                          <span class="eyebrow"
                            >QUESTIONS {{ group.questions[0]?.numbers?.[0] }}–{{
                              group.questions[group.questions.length - 1]?.numbers?.[0]
                            }}</span
                          >
                          <p>{{ group.content.text }}</p>
                          <strong>{{ group.instructions }}</strong>
                          @for (
                            image of group.layout === 'DIAGRAM'
                              ? group.content.imageUrls.slice(1)
                              : group.content.imageUrls;
                            track image
                          ) {
                            <img
                              class="question-image"
                              [src]="image | mediaUrl | async"
                              alt="Question group illustration"
                            />
                          }
                          @for (audio of group.content.audioUrls; track audio) {
                            <app-audio-player [src]="audio" label="Question group recording" />
                          }
                        </div>
                        <app-question-group
                          [group]="group"
                          [answers]="answers()[section.skill]"
                          (changed)="update($event.id, $event.answer)"
                        />
                      </section>
                    }
                  } @else {
                    @for (question of section.questions; track question._id) {
                      <app-question
                        [question]="question"
                        [answer]="answers()[section.skill][question._id]"
                        (changed)="update(question._id, $event)"
                      />
                    }
                  }
                </div>
              </div>
              <div class="question-pagination">
                <span>Question overview</span>
                @for (question of section.questions; track question._id) {
                  <a
                    [href]="'#question-' + question._id"
                    [class.answered]="hasAnswer(answers()[section.skill][question._id])"
                    >{{ question.numbers.join('–') }}</a
                  >
                }
              </div>
            } @else {
              <app-empty-state
                title="This exam is still taking shape"
                message="Add a section and some questions in the exam editor."
              />
            }
            <footer class="workspace-actions">
              <button
                class="btn btn-secondary"
                [disabled]="saving() || preview"
                (click)="save(true)"
              >
                <app-icon name="save" />Save progress
              </button>
              <div>
                <button
                  class="btn btn-secondary"
                  [disabled]="active() === 0"
                  (click)="go(active() - 1)"
                >
                  <app-icon name="back" />Previous
                </button>
                @if (active() < sections().length - 1) {
                  <button class="btn btn-primary" (click)="go(active() + 1)">
                    Next section<app-icon name="arrow" />
                  </button>
                } @else if (!preview) {
                  <button class="btn btn-primary" [disabled]="saving()" (click)="submit()">
                    Submit exam<app-icon name="check" />
                  </button>
                } @else {
                  <a class="btn btn-primary" routerLink="/teacher/exams"
                    >Close preview<app-icon name="check"
                  /></a>
                }
              </div>
            </footer>
          </main>
        </div>
      </div>
    } @else {
      <main id="main-content" class="page-container">
        <app-empty-state
          title="Practice unavailable"
          message="This attempt could not be found, or has already been submitted."
          ><a class="btn btn-primary" [routerLink]="preview ? '/teacher/exams' : '/'"
            >Back to your workspace</a
          ></app-empty-state
        >
      </main>
    }`,
})
export class Workspace implements OnInit, OnDestroy {
  private recordingState = inject(RecordingState);
  private data = inject(PracticeService);
  private feedback = inject(FeedbackService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  preview = !!this.route.snapshot.data['preview'];
  private id = this.route.snapshot.paramMap.get('id')!;
  private attempt = this.data
    .attempts()
    .find((attempt) => attempt._id === this.id && attempt.status === 'IN_PROGRESS');
  exam = computed(() =>
    this.data.exams().find((exam) => exam._id === (this.preview ? this.id : this.attempt?.examId)),
  );
  sections = computed(() => (this.exam() ? examSections(this.exam()!) : []));
  skills = computed(() => (this.exam() ? examSkills(this.exam()!) : []));
  active = signal(0);
  current = computed(() => this.sections()[this.active()]);
  answers = signal(structuredClone(this.attempt?.answers ?? emptyAnswers()));
  elapsed = signal(this.attempt?.elapsedSeconds ?? 0);
  saving = signal(false);
  dirty = signal(false);
  navOpen = signal(false);
  hasAnswer = hasAnswer;
  total = computed(() =>
    this.sections().reduce((sum, section) => sum + section.questions.length, 0),
  );
  answered = computed(() =>
    this.sections().reduce(
      (sum, section) =>
        sum +
        section.questions.filter((question) =>
          hasAnswer(this.answers()[section.skill][question._id]),
        ).length,
      0,
    ),
  );
  private interval?: ReturnType<typeof setInterval>;
  private debounce?: ReturnType<typeof setTimeout>;
  private submitted = false;
  ngOnInit() {
    if (!this.preview && this.attempt)
      this.interval = setInterval(() => this.elapsed.update((n) => n + 1), 1000);
  }
  update(id: string, answer: Answer) {
    const skill = this.current()!.skill;
    this.answers.update((all) => ({ ...all, [skill]: { ...all[skill], [id]: answer } }));
    if (!this.preview) {
      this.dirty.set(true);
      clearTimeout(this.debounce);
      this.debounce = setTimeout(() => void this.save(false), 900);
    }
  }
  async save(show: boolean): Promise<boolean> {
    clearTimeout(this.debounce);
    if (this.preview || !this.attempt || this.submitted) return true;
    this.saving.set(true);
    try {
      await this.data.saveProgress(this.id, this.answers(), this.elapsed());
      this.dirty.set(false);
      if (show) this.feedback.notify('Progress saved. You can pick up right here next time.');
      return true;
    } catch (error) {
      this.feedback.notify((error as Error).message, true);
      return false;
    } finally {
      this.saving.set(false);
    }
  }
  async go(index: number) {
    if (!this.recordingReady()) return;
    if (index < 0 || index >= this.sections().length) return;
    if (!(await this.save(false))) return;
    this.active.set(index);
    this.navOpen.set(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async submit() {
    if (!this.recordingReady()) return;
    const unanswered = this.total() - this.answered();
    if (
      !(await this.feedback.confirm(
        'Ready to hand it in?',
        unanswered
          ? `You have ${unanswered} unanswered questions. You can still submit, but your answers cannot be changed afterward.`
          : 'Your teacher will review your work and share personal feedback. Your answers cannot be changed after submission.',
        'Submit exam',
      ))
    )
      return;
    clearTimeout(this.debounce);
    this.saving.set(true);
    try {
      await this.data.submitAttempt(this.id, this.answers(), this.elapsed());
      this.submitted = true;
      this.dirty.set(false);
      this.feedback.notify('Practice submitted. A little closer to your goal!');
      await this.router.navigate(['/session', this.id, 'results']);
    } catch (error) {
      this.feedback.notify((error as Error).message, true);
    } finally {
      this.saving.set(false);
    }
  }
  private recordingReady() {
    if (this.recordingState.pending()) {
      this.feedback.notify(
        'Stop your recording and wait for it to save before leaving this section.',
        true,
      );
      return false;
    }
    return true;
  }
  canLeave() {
    return this.recordingReady() && this.save(false);
  }
  @HostListener('window:beforeunload', ['$event']) beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.recordingState.pending()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
  ngOnDestroy() {
    clearInterval(this.interval);
    clearTimeout(this.debounce);
  }
}
