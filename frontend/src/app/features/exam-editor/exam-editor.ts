import { examValidationError } from '../../core/models/exam-validation';
import {
  QUESTION_FORMATS,
  WRITING_TASK_TYPES,
  questionFormat,
  presetOptions,
} from '../../core/models/question-formats';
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
import {
  enableSkill,
  emptyExam,
  firstQuestionNumber,
  newGroup,
  renumber,
  syncTemplateQuestions,
  templateDriven,
} from './exam-factory';
import { QuestionGroupRenderer } from '../../shared/components/question-group-renderer';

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
    QuestionGroupRenderer,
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
                <fieldset class="listening-media-mode">
                  <legend>Listening media</legend>
                  <label [class.selected]="listeningMediaMode() === 'SHARED'">
                    <input
                      type="radio"
                      name="listeningMediaMode"
                      [checked]="listeningMediaMode() === 'SHARED'"
                      (change)="setListeningMediaMode('SHARED')"
                    />
                    <span
                      ><strong>One file for all parts</strong
                      ><small
                        >Use one continuous audio or video file across the four Listening
                        parts.</small
                      ></span
                    >
                  </label>
                  <label [class.selected]="listeningMediaMode() === 'PER_PART'">
                    <input
                      type="radio"
                      name="listeningMediaMode"
                      [checked]="listeningMediaMode() === 'PER_PART'"
                      (change)="setListeningMediaMode('PER_PART')"
                    />
                    <span
                      ><strong>One file per part</strong
                      ><small
                        >Attach a separate audio or video file to each Listening part.</small
                      ></span
                    >
                  </label>
                </fieldset>
                <label class="field-label">{{
                  listeningMediaMode() === 'SHARED'
                    ? 'Shared Listening file'
                    : section.title + ' file'
                }}</label>
                @for (media of listeningMediaUrls(); track media) {
                  <div class="attachment-row">
                    <app-audio-player
                      [src]="media"
                      [label]="
                        listeningMediaMode() === 'SHARED'
                          ? 'Shared Listening media'
                          : section.title + ' media'
                      "
                    /><button
                      class="icon-button"
                      aria-label="Remove Listening media"
                      (click)="removeListeningMedia(media)"
                    >
                      <app-icon name="trash" />
                    </button>
                  </div>
                }
                <app-file-uploader
                  accept="audio/*,video/mp4,video/webm,video/quicktime,video/ogg"
                  [label]="
                    listeningMediaMode() === 'SHARED'
                      ? 'Upload one file for all Listening parts'
                      : 'Upload a file for ' + section.title
                  "
                  (uploaded)="attachListeningMedia($event)"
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
                @if (section.skill === 'writing') {
                  <label class="field-label"
                    >Writing task type
                    <select
                      [ngModel]="writingTask()?.taskType || 'OTHER'"
                      (ngModelChange)="setWritingType($event)"
                    >
                      @for (type of writingTypes(); track type[0]) {
                        <option [value]="type[0]">{{ type[1] }}</option>
                      }
                    </select>
                  </label>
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
                        >Question format<select
                          [ngModel]="formatFor(group)?.code"
                          (ngModelChange)="setFormat(group, $event)"
                        >
                          @for (format of formatsFor(section.skill); track format.code) {
                            <option [value]="format.code">{{ format.label }}</option>
                          }
                        </select></label
                      ><label
                        >Instructions<input
                          [(ngModel)]="group.instructions"
                          (ngModelChange)="dirty = true"
                          placeholder="e.g. Choose ONE answer."
                      /></label>
                    </div>
                    <div class="form-two-columns">
                      <label
                        >Question layout<select
                          [ngModel]="group.layout || 'LIST'"
                          (ngModelChange)="setLayout(group, $event)"
                        >
                          <option value="LIST">Question list</option>
                          @if (group.type !== 'MULTIPLE_CHOICE') {
                            <option value="INLINE">Text with gaps</option>
                            <option value="TABLE">Table with gaps</option>
                            <option value="FLOW_CHART">Flow chart with gaps</option>
                            <option value="DIAGRAM">Labels on an image</option>
                          }
                        </select></label
                      >
                      @if (group.type === 'TEXT') {
                        <label
                          >Answer word limit (optional)<input
                            type="number"
                            min="1"
                            max="100"
                            [ngModel]="group.wordLimit"
                            (ngModelChange)="setWordLimit(group, $event)"
                        /></label>
                      }
                    </div>
                    @if (group.layout && group.layout !== 'LIST' && group.layout !== 'DIAGRAM') {
                      <label class="field-label" [for]="'template-' + group._id">{{
                        group.layout === 'TABLE'
                          ? 'Table rows (separate columns with |)'
                          : group.layout === 'FLOW_CHART'
                            ? 'Flow chart steps (one per line)'
                            : 'Text with answer gaps'
                      }}</label>
                      <p class="small-text muted">
                        Place each answer number in brackets, for example [{{
                          firstNumber(group)
                        }}]. Each answer must appear once.
                        @if (templateDriven(group)) {
                          Questions are created automatically from consecutive answer numbers.
                        }
                      </p>
                      <textarea
                        [id]="'template-' + group._id"
                        rows="5"
                        [ngModel]="group.template"
                        (ngModelChange)="setTemplate(group, $event)"
                        (blur)="finishTemplate(group)"
                      ></textarea>
                      @if (templateDriven(group)) {
                        <p class="small-text muted">
                          {{ group.questions.length }} answer slots created. Edit the template to add
                          or remove empty slots; individual prompts and attachments are optional.
                        </p>
                      }
                    }
                    @if (group.layout === 'DIAGRAM') {
                      <p class="small-text muted">
                        Upload a map, plan or diagram below. Position each answer using horizontal
                        and vertical percentages (0–100).
                      </p>
                      @for (
                        position of group.labelPositions;
                        track position.questionId;
                        let p = $index
                      ) {
                        <div class="form-two-columns">
                          <label
                            >Answer {{ group.questions[p]?.numbers?.[0] }} — horizontal %<input
                              type="number"
                              min="0"
                              max="100"
                              [(ngModel)]="position.x"
                              (ngModelChange)="dirty = true"
                          /></label>
                          <label
                            >Vertical %<input
                              type="number"
                              min="0"
                              max="100"
                              [(ngModel)]="position.y"
                              (ngModelChange)="dirty = true"
                          /></label>
                        </div>
                      }
                    }
                    @if (formatFor(group)?.sharedOptions) {
                      <label class="field-label">Shared answer choices</label>
                      <p class="small-text muted">
                        These choices are available for every question in this group and may be
                        reused.
                      </p>
                      @for (option of group.options; track option.id) {
                        <div class="editor-question-heading">
                          <input
                            aria-label="Shared option label"
                            [(ngModel)]="option.label"
                            (ngModelChange)="dirty = true"
                          />
                          <input
                            aria-label="Shared option text"
                            [(ngModel)]="option.text"
                            (ngModelChange)="dirty = true"
                            placeholder="Answer choice"
                          />
                          <button
                            class="icon-button"
                            aria-label="Remove shared option"
                            (click)="removeSharedOption(group, option.id)"
                          >
                            <app-icon name="close" />
                          </button>
                        </div>
                      }
                      <button class="text-button" (click)="addSharedOption(group)">
                        <app-icon name="plus" />Add shared choice
                      </button>
                    }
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
                        @if (formatFor(group)?.preset) {
                          <p class="small-text muted">
                            {{ formatFor(group)?.preset?.join(' / ') }}
                          </p>
                        } @else if (question.type !== 'TEXT' && !formatFor(group)?.sharedOptions) {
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
                    @if (!templateDriven(group)) {
                      <button class="btn btn-secondary btn-small" (click)="addQuestion(group)">
                        <app-icon name="plus" />Add question
                      </button>
                    }
                    <details class="preview-section">
                      <summary>Preview this question group</summary>
                      <app-question-group [group]="group" />
                    </details>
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
              @for (media of section.content.audioUrls; track media) {
                <app-audio-player [src]="media" label="Listening media preview" />
              }
              @for (group of section.groups; track group._id) {
                <h3>{{ formatFor(group)?.label }}</h3>
                <p>{{ group.instructions }}</p>
                <p>{{ group.content.text }}</p>
                @for (
                  image of group.layout === 'DIAGRAM'
                    ? group.content.imageUrls.slice(1)
                    : group.content.imageUrls;
                  track image
                ) {
                  <img
                    class="question-image"
                    [src]="image | mediaUrl | async"
                    alt="Question group preview"
                  />
                }
                <app-question-group [group]="group" [readonly]="true" />
              }
              @for (
                question of section.groups.length ? [] : section.questions;
                track question._id
              ) {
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
            Publish <strong>{{ exam.title }}</strong> to enable private exam links.<br />Export one
            link for each learner session from your exam list.
          </p>
          <div class="skill-list">
            @for (skill of skills(); track skill) {
              <app-skill-badge [skill]="skill" />
            }
          </div>
          <div class="info-note">
            <app-icon name="help" />After publishing, export a link from the exam list for each
            learner session. Edit a copy to preserve existing work.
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
              : 'Only learners with an exported link can open this exam.'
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
  formatFor = questionFormat;
  formatsFor(skill: Skill) {
    return QUESTION_FORMATS.filter((format) => format.skills.includes(skill));
  }
  writingTask() {
    const id = this.current()?.id;
    return [this.exam.writing?.task1, this.exam.writing?.task2].find((task) => task?._id === id);
  }
  writingTypes() {
    return this.current()?.id === this.exam.writing?.task1?._id
      ? WRITING_TASK_TYPES.task1
      : WRITING_TASK_TYPES.task2;
  }
  setWritingType(type: string) {
    const task = this.writingTask();
    if (task) task.taskType = type;
    this.dirty = true;
  }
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
    if (
      group.type !== 'TEXT' &&
      !questionFormat(group)?.sharedOptions &&
      !questionFormat(group)?.preset
    ) {
      question.options = ['A', 'B', 'C'].map((label) => ({ id: newId(), label, text: '' }));
      if (group.type === 'MULTIPLE_CHOICE') question.requiredSelections = 2;
    }
    // Give a new question a unique old number so existing template slots remain stable.
    question.numbers = [Math.max(0, ...group.questions.flatMap((q) => q.numbers)) + 1];
    group.questions.push(question);
    this.renumber();
    if (group.layout === 'DIAGRAM') this.syncPositions(group);
    else if (group.layout && group.layout !== 'LIST')
      group.template = `${group.template || ''}\n[${question.numbers[0]}]`.trim();
    this.dirty = true;
  }
  removeQuestion(group: QuestionGroup, question: Question) {
    group.template = (group.template ?? '').replace(/\[(\d+)\]/g, (token, number) =>
      question.numbers.includes(Number(number)) ? '____' : token,
    );
    group.labelPositions = group.labelPositions?.filter((p) => p.questionId !== question._id);
    group.questions.splice(group.questions.indexOf(question), 1);
    this.renumber();
    this.dirty = true;
  }
  setFormat(group: QuestionGroup, code: string) {
    const format = QUESTION_FORMATS.find(
      (item) => item.code === code && item.skills.includes(this.current()!.skill),
    );
    if (!format) return;
    const type = format.type;
    group.type = type;
    group.formatCode = code;
    group.formatVersion = undefined;
    group.options = format.preset
      ? presetOptions(group)
      : format.sharedOptions
        ? ['A', 'B', 'C'].map((label) => ({ id: newId(), label, text: '' }))
        : [];
    group.wordLimit = type === 'TEXT' ? 2 : undefined;
    group.instructions = format.preset
      ? `Choose ${format.preset.join(', ')}.`
      : type === 'TEXT'
        ? 'Write NO MORE THAN 2 WORDS for each answer.'
        : type === 'MULTIPLE_CHOICE'
          ? 'Choose TWO answers.'
          : 'Choose ONE answer for each question.';
    for (const question of group.questions) {
      question.type = type;
      question.options =
        type === 'TEXT' || format.sharedOptions || format.preset
          ? []
          : ['A', 'B', 'C'].map((label) => ({ id: newId(), label, text: '' }));
      question.requiredSelections = type === 'MULTIPLE_CHOICE' ? 2 : undefined;
    }
    this.renumber();
    this.setLayout(group, format.layout ?? 'LIST');
    this.dirty = true;
  }
  setLayout(group: QuestionGroup, layout: NonNullable<QuestionGroup['layout']>) {
    group.layout = group.type === 'MULTIPLE_CHOICE' ? 'LIST' : layout;
    if (layout === 'DIAGRAM') this.syncPositions(group);
    else if (layout !== 'LIST') {
      group.template ||= group.questions
        .map(
          (question) =>
            `${question.content.text || 'Answer'} ${layout === 'TABLE' ? '| ' : ''}[${question.numbers[0]}]`,
        )
        .join('\n');
    }
    this.dirty = true;
  }
  templateDriven = templateDriven;
  firstNumber(group: QuestionGroup) {
    return firstQuestionNumber(this.exam, group);
  }
  setTemplate(group: QuestionGroup, value: string) {
    group.template = value;
    syncTemplateQuestions(this.exam, group);
    this.refreshGroup(group);
    this.dirty = true;
  }
  finishTemplate(group: QuestionGroup) {
    const result = syncTemplateQuestions(this.exam, group, true);
    if (result === 'protected')
      this.feedback.notify(
        'A removed answer has its own prompt or attachment. Remove that question explicitly or restore its answer number.',
        true,
      );
    this.refreshGroup(group);
  }
  private refreshGroup(group: QuestionGroup) {
    // The preview uses signal inputs; a new reference refreshes its computed rows and answers.
    const groups = this.current()?.groups;
    const index = groups?.findIndex((item) => item._id === group._id) ?? -1;
    if (groups && index >= 0) groups[index] = { ...group };
  }
  syncPositions(group: QuestionGroup) {
    group.labelPositions = group.questions.map(
      (question, index) =>
        group.labelPositions?.find((p) => p.questionId === question._id) ?? {
          questionId: question._id,
          x: 50,
          y: Math.min(90, 10 + index * 15),
        },
    );
  }
  addSharedOption(group: QuestionGroup) {
    group.options ??= [];
    group.options.push({
      id: newId(),
      label: String.fromCharCode(65 + group.options.length),
      text: '',
    });
    this.dirty = true;
  }
  setWordLimit(group: QuestionGroup, value: number | null) {
    group.wordLimit = value ?? undefined;
    if (/^Write NO MORE THAN \d+ WORDS for each answer\.$/.test(group.instructions)) {
      group.instructions = value
        ? `Write NO MORE THAN ${value} WORDS for each answer.`
        : 'Write your answer for each question.';
    }
    this.dirty = true;
  }
  removeSharedOption(group: QuestionGroup, id: string) {
    group.options = group.options?.filter((option) => option.id !== id);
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
  listeningMediaMode() {
    const listening = this.exam.listening;
    return listening?.mediaMode ?? (listening?.audioUrls.length ? 'SHARED' : 'PER_PART');
  }
  setListeningMediaMode(mode: 'SHARED' | 'PER_PART') {
    if (this.exam.listening) this.exam.listening.mediaMode = mode;
    this.dirty = true;
  }
  listeningMediaUrls() {
    if (!this.exam.listening) return [];
    if (this.listeningMediaMode() === 'SHARED') return this.exam.listening.audioUrls;
    return (
      this.exam.listening.parts.find((part) => part._id === this.current()?.id)?.audioUrls ?? []
    );
  }
  attachListeningMedia(url: string) {
    const list = this.listeningMediaUrls();
    list.splice(0, list.length, url);
    this.dirty = true;
  }
  removeListeningMedia(url: string) {
    const list = this.listeningMediaUrls();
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
