import { examValidationError } from '../../core/models/exam-validation';
import { Component, HostListener, inject, signal } from '@angular/core';
import { AsyncPipe, TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PracticeService } from '../../core/services/practice.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { MediaUrlPipe } from '../../core/services/media.service';
import {
  Exam,
  Question,
  QuestionGroup,
  QuestionType,
  SKILLS,
  Skill,
  content,
  examSections,
  examSkills,
  newId,
} from '../../core/models/practice';
import { Icon } from '../../shared/ui/icon';
import { SkillBadge } from '../../shared/ui/badges';
import { EmptyState } from '../../shared/ui/empty-state';
import { AudioPlayer, FileUploader } from '../../shared/components/media-components';
import { enableSkill, emptyExam, newGroup, renumber } from './exam-factory';

@Component({
  selector: 'app-exam-editor',
  imports: [
    FormsModule,
    RouterLink,
    AsyncPipe,
    TitleCasePipe,
    MediaUrlPipe,
    Icon,
    SkillBadge,
    EmptyState,
    AudioPlayer,
    FileUploader,
  ],
  template: ` <a class="back-link" routerLink="/teacher/exams"
      ><app-icon name="back" />Back to exams</a
    >
    <div class="page-heading">
      <div>
        <span class="eyebrow">MAKE ROOM FOR YOUR STUDENTS TO GROW</span>
        <h1>
          {{ editing ? 'Edit practice exam' : 'Create a new exam' }}<span class="title-dot">.</span>
        </h1>
        <p>
          {{
            copied
              ? 'A fresh copy keeps the original exam and student history intact.'
              : 'A thoughtful practice session starts with you.'
          }}
        </p>
      </div>
      <button class="btn btn-secondary" [disabled]="saving()" (click)="save(false)">
        <app-icon name="save" />Save draft
      </button>
    </div>
    @if (missing) {
      <app-empty-state
        title="Exam not found"
        message="Return to your exams to create a new practice session."
      />
    } @else {
      <nav class="wizard-steps" aria-label="Exam creation steps">
        @for (label of steps; track label; let i = $index) {
          <button [class.active]="step() === i" [class.complete]="step() > i" (click)="jump(i)">
            <span>
              @if (step() > i) {
                <app-icon name="check" />
              } @else {
                {{ i + 1 }}
              }</span
            >{{ label }}
          </button>
        }
      </nav>
      @if (step() === 0) {
        <section class="card wizard-basic">
          <div class="form-section-heading">
            <span class="stat-icon blue"><app-icon name="exams" /></span>
            <div>
              <h2>Start with the basics</h2>
              <p>Give your practice a name and choose what to focus on.</p>
            </div>
          </div>
          <label class="field-label" for="examTitle">Exam title <span>*</span></label
          ><input
            id="examTitle"
            [(ngModel)]="exam.title"
            (ngModelChange)="dirty = true"
            placeholder="e.g. IELTS Practice Test 02"
          /><label class="field-label" for="examDescription">Description</label
          ><textarea
            id="examDescription"
            rows="4"
            [(ngModel)]="exam.description"
            (ngModelChange)="dirty = true"
            placeholder="A few words to help your students know what to expect…"
          ></textarea
          ><label class="field-label">Choose your skills <span>*</span></label>
          <p class="muted small-text">Create a full test or focus on just one skill.</p>
          <div class="skill-selector">
            @for (skill of allSkills; track skill) {
              <label [class.selected]="!!exam[skill]"
                ><input
                  type="checkbox"
                  [checked]="!!exam[skill]"
                  (change)="toggleSkill(skill)" /><span [class]="'skill-icon ' + skill"
                  ><app-icon [name]="skill" /></span
                ><strong>{{ skill | titlecase }}</strong
                ><small>{{ skillDescriptions[skill] }}</small
                ><span class="selection-check"><app-icon name="check" /></span
              ></label>
            }
          </div>
          <label class="field-label" for="cover">Cover illustration</label
          ><select id="cover" [(ngModel)]="exam.cover" (ngModelChange)="dirty = true">
            @for (cover of covers; track cover) {
              <option [value]="cover">{{ cover | titlecase }}</option>
            }
          </select>
        </section>
      }
      @if (step() === 1) {
        <div class="editor-workspace">
          <aside class="card editor-sections">
            <span class="nav-caption">EXAM CONTENT</span>
            @for (skill of skills(); track skill) {
              <div class="workspace-skill">
                <app-icon [name]="skill" /><strong>{{ skill | titlecase }}</strong>
              </div>
              @for (section of sections(); track section.id; let i = $index) {
                @if (section.skill === skill) {
                  <button [class.active]="active() === i" (click)="active.set(i)">
                    {{ section.title }}<app-icon name="chevron" />
                  </button>
                }
              }
            }
          </aside>
          <section class="card editor-content">
            @if (current(); as section) {
              <div class="section-heading">
                <div>
                  <span class="eyebrow">{{ section.skill | titlecase }}</span>
                  <h2>{{ section.title }}</h2>
                </div>
                <button class="text-button danger-text" (click)="removeSection()">
                  Remove section
                </button>
              </div>
              @if (section.skill === 'listening') {
                <label class="field-label">Part recording</label>
                @for (audio of partAudios(); track audio) {
                  <div class="attachment-row">
                    <app-audio-player [src]="audio" /><button
                      class="icon-button"
                      aria-label="Remove audio"
                      (click)="removeAudio(audio)"
                    >
                      <app-icon name="trash" />
                    </button>
                  </div>
                }
                <app-file-uploader
                  accept="audio/*"
                  label="Upload this part’s audio"
                  (uploaded)="attachAudio($event)"
                />
              }
              @if (
                section.skill === 'reading' ||
                section.skill === 'writing' ||
                (section.skill === 'speaking' && section.bulletPoints)
              ) {
                @if (section.skill === 'reading') {
                  <label class="field-label" for="passageTitle">Passage title</label
                  ><input
                    id="passageTitle"
                    [ngModel]="passageTitle()"
                    (ngModelChange)="setPassageTitle($event)"
                    placeholder="A title for this reading passage"
                  />
                }
                <label class="field-label" for="sectionContent">{{
                  section.skill === 'reading' ? 'Passage text' : 'Task prompt'
                }}</label
                ><textarea
                  id="sectionContent"
                  rows="7"
                  [(ngModel)]="section.content.text"
                  (ngModelChange)="dirty = true"
                  placeholder="Type the text, or upload an image below…"
                ></textarea>
                <div class="image-attachments">
                  @for (image of section.content.imageUrls; track image) {
                    <div>
                      <img [src]="image | mediaUrl | async" alt="Uploaded task image" /><button
                        class="icon-button"
                        aria-label="Remove image"
                        (click)="removeImage(section.content.imageUrls, image)"
                      >
                        <app-icon name="close" />
                      </button>
                    </div>
                  }
                </div>
                <app-file-uploader
                  (uploaded)="section.content.imageUrls.push($event); dirty = true"
                />
              }
              @if (section.bulletPoints) {
                <label class="field-label" for="cueBullets"
                  >Cue card bullet points (one per line)</label
                ><textarea
                  id="cueBullets"
                  rows="4"
                  [ngModel]="
                    section.bulletPoints.join(
                      '
'
                    )
                  "
                  (ngModelChange)="setBullets($event)"
                ></textarea>
              }
              @if (section.skill === 'listening' || section.skill === 'reading') {
                @for (group of section.groups; track group._id; let g = $index) {
                  <section class="editor-group">
                    <div class="section-heading">
                      <h3>Question group {{ g + 1 }}</h3>
                      <button
                        class="icon-button danger-icon"
                        aria-label="Remove question group"
                        (click)="removeGroup(group)"
                      >
                        <app-icon name="trash" />
                      </button>
                    </div>
                    <div class="form-two-columns">
                      <label
                        >Answer type<select
                          [ngModel]="group.type"
                          (ngModelChange)="setType(group, $event)"
                        >
                          <option value="TEXT">Short text / completion</option>
                          <option value="SINGLE_CHOICE">Single choice / matching / T-F-NG</option>
                          <option value="MULTIPLE_CHOICE">Multiple choice</option>
                        </select></label
                      ><label
                        >Instructions<input
                          [(ngModel)]="group.instructions"
                          (ngModelChange)="dirty = true"
                          placeholder="e.g. Choose ONE answer."
                      /></label>
                    </div>
                    <label class="field-label">Shared question text or image</label
                    ><textarea
                      rows="2"
                      [(ngModel)]="group.content.text"
                      (ngModelChange)="dirty = true"
                      placeholder="Instructions or context shared by this group"
                    ></textarea>
                    <div class="image-attachments">
                      @for (image of group.content.imageUrls; track image) {
                        <div>
                          <img [src]="image | mediaUrl | async" alt="Question group image" /><button
                            class="icon-button"
                            aria-label="Remove group image"
                            (click)="removeImage(group.content.imageUrls, image)"
                          >
                            <app-icon name="close" />
                          </button>
                        </div>
                      }
                    </div>
                    <app-file-uploader
                      (uploaded)="group.content.imageUrls.push($event); dirty = true"
                    />
                    @for (question of group.questions; track question._id) {
                      <div class="editor-question">
                        <div class="editor-question-heading">
                          <span class="question-number">{{ question.numbers.join('–') }}</span
                          ><input
                            [attr.aria-label]="'Question ' + question.numbers.join('-') + ' prompt'"
                            [(ngModel)]="question.content.text"
                            (ngModelChange)="dirty = true"
                            placeholder="Question text (optional if shown in the image)"
                          /><button
                            class="icon-button"
                            aria-label="Remove question"
                            (click)="removeQuestion(group, question)"
                          >
                            <app-icon name="close" />
                          </button>
                        </div>
                        @if (question.type !== 'TEXT') {
                          <div class="option-editor">
                            @for (option of question.options; track option.id) {
                              <label
                                ><span>{{ option.label }}</span
                                ><input
                                  [attr.aria-label]="'Option ' + option.label"
                                  [(ngModel)]="option.text"
                                  (ngModelChange)="dirty = true"
                                  placeholder="Answer option" /><button
                                  class="icon-button"
                                  aria-label="Remove option"
                                  (click)="removeOption(question, option.id)"
                                >
                                  <app-icon name="close" /></button
                              ></label>
                            }
                            <button class="text-button" (click)="addOption(question)">
                              <app-icon name="plus" />Add option
                            </button>
                            @if (question.type === 'MULTIPLE_CHOICE') {
                              <label
                                >Number of selections<input
                                  type="number"
                                  min="2"
                                  [max]="question.options.length"
                                  [(ngModel)]="question.requiredSelections"
                                  (ngModelChange)="renumber(); dirty = true"
                              /></label>
                            }
                          </div>
                        }
                        <details class="question-attachments">
                          <summary>Attach an image or audio to this question</summary>
                          <app-file-uploader
                            (uploaded)="question.content.imageUrls.push($event); dirty = true"
                          /><app-file-uploader
                            accept="audio/*"
                            label="Upload question audio"
                            (uploaded)="question.content.audioUrls.push($event); dirty = true"
                          /><small
                            >{{ question.content.imageUrls.length }} images ·
                            {{ question.content.audioUrls.length }} audio files attached</small
                          >
                        </details>
                      </div>
                    }
                    <button class="btn btn-secondary btn-small" (click)="addQuestion(group)">
                      <app-icon name="plus" />Add question
                    </button>
                  </section>
                }
                <button class="btn btn-secondary" (click)="addGroup()">
                  <app-icon name="plus" />Add question group
                </button>
              }
              @if (section.skill === 'speaking') {
                <div class="section-heading">
                  <h3>{{ section.bulletPoints ? 'Follow-up questions' : 'Speaking questions' }}</h3>
                  <button class="text-button" (click)="addSpeakingQuestion()">
                    <app-icon name="plus" />Add question
                  </button>
                </div>
                @for (question of section.questions; track question._id) {
                  @if (question._id !== section.id || !section.bulletPoints) {
                    <div class="editor-question-heading">
                      <app-icon name="speaking" /><textarea
                        rows="2"
                        [(ngModel)]="question.content.text"
                        (ngModelChange)="dirty = true"
                        placeholder="What would you like to ask?"
                      ></textarea
                      ><button
                        class="icon-button"
                        aria-label="Remove speaking question"
                        (click)="removeSpeakingQuestion(question._id)"
                      >
                        <app-icon name="close" />
                      </button>
                    </div>
                  }
                }
              }
            } @else {
              <app-empty-state
                title="No sections yet"
                message="Go back to Basic info and select a skill."
              />
            }
          </section>
        </div>
      }
      @if (step() === 2) {
        <section class="card wizard-preview">
          <span class="eyebrow">A STUDENT'S FIRST IMPRESSION</span>
          <h2>{{ exam.title }}</h2>
          <p>{{ exam.description || 'Your next opportunity to practise and grow.' }}</p>
          <div class="skill-list">
            @for (skill of skills(); track skill) {
              <app-skill-badge [skill]="skill" />
            }
          </div>
          <div class="preview-summary">
            <span
              ><strong>{{ sections().length }}</strong
              >sections</span
            ><span
              ><strong>{{ questionCount() }}</strong
              >questions / tasks</span
            ><span><strong>Personal</strong>teacher feedback</span>
          </div>
          @for (section of sections(); track section.id) {
            <details class="preview-section">
              <summary>
                <app-icon [name]="section.skill" />{{ section.skill | titlecase }} ·
                {{ section.title }}<span>{{ section.questions.length }} responses</span
                ><app-icon name="down" />
              </summary>
              <p class="passage-text">{{ section.content.text }}</p>
              @for (image of section.content.imageUrls; track image) {
                <img
                  class="question-image"
                  [src]="image | mediaUrl | async"
                  alt="Section preview"
                />
              }
              @for (question of section.questions; track question._id) {
                <p>
                  <strong>{{ question.numbers.join('–') }}.</strong>
                  {{ question.content.text || 'See the attached question image' }}
                </p>
              }
            </details>
          }
        </section>
      }
      @if (step() === 3) {
        <section class="card publish-panel">
          <span class="publish-icon"><app-icon name="globe" /></span
          ><span class="eyebrow">READY TO MAKE A DIFFERENCE?</span>
          <h2>Your next practice is ready.</h2>
          <p>
            Publish <strong>{{ exam.title }}</strong> to make it available<br />to every student in
            your classroom.
          </p>
          <div class="skill-list">
            @for (skill of skills(); track skill) {
              <app-skill-badge [skill]="skill" />
            }
          </div>
          <div class="info-note">
            <app-icon name="help" />Students can start right away. Once they begin, edit a copy to
            preserve their work.
          </div>
          <button class="btn btn-primary btn-large" [disabled]="saving()" (click)="save(true)">
            {{ saving() ? 'Publishing…' : 'Publish exam' }}<app-icon name="arrow" /></button
          ><button class="text-button" (click)="save(false)">Save as draft for now</button>
        </section>
      }
      <div class="wizard-footer">
        <span
          ><app-icon name="lock" />{{
            step() === 3
              ? 'You’re in control of when your exam goes live.'
              : 'Your students won’t see this until you publish.'
          }}</span
        >
        <div>
          @if (step() > 0) {
            <button class="btn btn-secondary" (click)="step.set(step() - 1)">
              <app-icon name="back" />Previous
            </button>
          }
          @if (step() < 3) {
            <button class="btn btn-primary" (click)="next()">
              {{
                step() === 0
                  ? 'Add content'
                  : step() === 1
                    ? 'Preview exam'
                    : 'Continue to publish'
              }}<app-icon name="arrow" />
            </button>
          }
        </div>
      </div>
    }`,
})
export class ExamEditor {
  private data = inject(PracticeService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private feedback = inject(FeedbackService);
  allSkills = SKILLS;
  covers = ['mountains', 'forest', 'writing', 'speaking', 'listening'];
  steps = ['Basic info', 'Add content', 'Preview', 'Publish'];
  skillDescriptions: Record<Skill, string> = {
    listening: 'Listen & understand',
    reading: 'Read & discover',
    writing: 'Think & express',
    speaking: 'Speak & connect',
  };
  exam: Exam;
  editing = false;
  copied = false;
  missing = false;
  dirty = false;
  step = signal(0);
  active = signal(0);
  saving = signal(false);
  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    const existing = this.data.exams().find((exam) => exam._id === id);
    this.missing = !!id && !existing;
    this.exam = existing ? structuredClone(existing) : emptyExam();
    if (
      existing &&
      (existing.status !== 'DRAFT' ||
        this.data.attempts().some((attempt) => attempt.examId === existing._id))
    ) {
      this.exam._id = newId();
      this.exam.title += ' — copy';
      this.exam.status = 'DRAFT';
      this.exam.createdAt = new Date().toISOString();
      this.copied = true;
      this.dirty = true;
    } else this.editing = !!existing;
    if (!id) for (const skill of SKILLS) enableSkill(this.exam, skill);
  }
  sections() {
    return examSections(this.exam);
  }
  skills() {
    return examSkills(this.exam);
  }
  current() {
    return this.sections()[this.active()];
  }
  questionCount() {
    return this.sections().reduce((sum, section) => sum + section.questions.length, 0);
  }
  toggleSkill(skill: Skill) {
    if (this.exam[skill]) this.exam[skill] = null;
    else enableSkill(this.exam, skill);
    this.active.set(0);
    this.dirty = true;
  }
  validateBasic() {
    if (!this.exam.title.trim()) {
      this.feedback.notify('Give your exam a title first.', true);
      return false;
    }
    if (!this.skills().length) {
      this.feedback.notify('Select at least one skill.', true);
      return false;
    }
    return true;
  }
  validateContent() {
    const error = examValidationError(this.exam);
    if (error) this.feedback.notify(error, true);
    return !error;
  }
  next() {
    if (!this.validateBasic() || (this.step() >= 1 && !this.validateContent())) return;
    this.step.update((value) => Math.min(3, value + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  jump(index: number) {
    if (index <= this.step()) this.step.set(index);
    else if (this.validateBasic() && (index === 1 || this.validateContent())) this.step.set(index);
  }
  renumber() {
    renumber(this.exam);
  }
  addGroup() {
    const section = this.current();
    if (!section) return;
    section.groups.push(newGroup());
    this.renumber();
    this.dirty = true;
  }
  removeGroup(group: QuestionGroup) {
    const section = this.current();
    if (!section) return;
    section.groups.splice(section.groups.indexOf(group), 1);
    this.renumber();
    this.dirty = true;
  }
  addQuestion(group: QuestionGroup) {
    const question: Question = {
      _id: newId(),
      numbers: [1],
      content: content(),
      type: group.type,
      options: [],
    };
    if (group.type !== 'TEXT') {
      question.options = ['A', 'B', 'C'].map((label) => ({ id: newId(), label, text: '' }));
      if (group.type === 'MULTIPLE_CHOICE') question.requiredSelections = 2;
    }
    group.questions.push(question);
    this.renumber();
    this.dirty = true;
  }
  removeQuestion(group: QuestionGroup, question: Question) {
    group.questions.splice(group.questions.indexOf(question), 1);
    this.renumber();
    this.dirty = true;
  }
  setType(group: QuestionGroup, type: QuestionType) {
    group.type = type;
    for (const question of group.questions) {
      question.type = type;
      question.options =
        type === 'TEXT' ? [] : ['A', 'B', 'C'].map((label) => ({ id: newId(), label, text: '' }));
      question.requiredSelections = type === 'MULTIPLE_CHOICE' ? 2 : undefined;
    }
    this.renumber();
    this.dirty = true;
  }
  addOption(question: Question) {
    question.options.push({
      id: newId(),
      label: String.fromCharCode(65 + question.options.length),
      text: '',
    });
    this.dirty = true;
  }
  removeOption(question: Question, id: string) {
    question.options = question.options.filter((option) => option.id !== id);
    question.options.forEach((option, index) => (option.label = String.fromCharCode(65 + index)));
    this.dirty = true;
  }
  partAudios() {
    return (
      this.exam.listening?.parts.find((part) => part._id === this.current()?.id)?.audioUrls ?? []
    );
  }
  attachAudio(url: string) {
    this.partAudios().push(url);
    this.dirty = true;
  }
  removeAudio(url: string) {
    const list = this.partAudios();
    list.splice(list.indexOf(url), 1);
    this.dirty = true;
  }
  removeImage(list: string[], url: string) {
    list.splice(list.indexOf(url), 1);
    this.dirty = true;
  }
  passageTitle() {
    return (
      this.exam.reading?.passages.find((passage) => passage._id === this.current()?.id)?.title ?? ''
    );
  }
  setPassageTitle(value: string) {
    const passage = this.exam.reading?.passages.find(
      (passage) => passage._id === this.current()?.id,
    );
    if (passage) passage.title = value;
    this.dirty = true;
  }
  setBullets(value: string) {
    if (this.exam.speaking?.part2.cueCard)
      this.exam.speaking.part2.cueCard.bulletPoints = value.split('\n');
    this.dirty = true;
  }
  addSpeakingQuestion() {
    const section = this.current();
    const speaking = this.exam.speaking;
    if (!section || !speaking) return;
    const question = { _id: newId(), content: content() };
    if (section.title === 'Part 1') {
      if (!speaking.part1.topics.length)
        speaking.part1.topics.push({ title: 'Introduction', questions: [] });
      speaking.part1.topics[0].questions.push(question);
    } else if (section.title === 'Part 2') speaking.part2.followUpQuestions.push(question);
    else speaking.part3.questions.push(question);
    this.dirty = true;
  }
  removeSpeakingQuestion(id: string) {
    const speaking = this.exam.speaking;
    if (!speaking) return;
    for (const topic of speaking.part1.topics)
      topic.questions = topic.questions.filter((question) => question._id !== id);
    speaking.part2.followUpQuestions = speaking.part2.followUpQuestions.filter(
      (question) => question._id !== id,
    );
    speaking.part3.questions = speaking.part3.questions.filter((question) => question._id !== id);
    this.active.set(Math.min(this.active(), this.sections().length - 1));
    this.dirty = true;
  }
  async removeSection() {
    const section = this.current();
    if (
      !section ||
      !(await this.feedback.confirm(
        'Remove this section?',
        `The content of ${section.skill} ${section.title} will be removed from this draft.`,
        'Remove section',
        true,
      ))
    )
      return;
    if (section.skill === 'listening')
      this.exam.listening!.parts = this.exam.listening!.parts.filter(
        (part) => part._id !== section.id,
      );
    if (section.skill === 'reading')
      this.exam.reading!.passages = this.exam.reading!.passages.filter(
        (passage) => passage._id !== section.id,
      );
    if (section.skill === 'writing') {
      if (this.exam.writing!.task1?._id === section.id) this.exam.writing!.task1 = null;
      else this.exam.writing!.task2 = null;
    }
    if (section.skill === 'speaking') {
      if (section.title === 'Part 1') this.exam.speaking!.part1.topics = [];
      if (section.title === 'Part 2') {
        this.exam.speaking!.part2.cueCard = null;
        this.exam.speaking!.part2.followUpQuestions = [];
      }
      if (section.title === 'Part 3') this.exam.speaking!.part3.questions = [];
    }
    this.active.set(Math.max(0, this.active() - 1));
    this.renumber();
    this.dirty = true;
  }
  async save(publish: boolean) {
    if (!this.validateBasic() || (publish && !this.validateContent())) return;
    this.saving.set(true);
    try {
      this.exam.title = this.exam.title.trim();
      this.exam.status = publish ? 'PUBLISHED' : 'DRAFT';
      await this.data.saveExam(this.exam);
      this.dirty = false;
      this.feedback.notify(
        publish
          ? 'Your exam is published. Let the learning begin!'
          : 'Draft saved. Come back whenever inspiration strikes.',
      );
      await this.router.navigateByUrl('/teacher/exams');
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
        'Leave this draft?',
        'You have unsaved changes. Save your draft before leaving to keep them.',
        'Leave without saving',
        true,
      )
    );
  }
  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
}
