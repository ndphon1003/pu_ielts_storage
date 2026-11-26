import { AsyncPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { Answer, Question, QuestionGroup } from '../../core/models/practice';
import { effectiveQuestions, questionFormat } from '../../core/models/question-formats';
import { MediaUrlPipe } from '../../core/services/media.service';
import { QuestionRenderer } from './question-renderer';

/** Text is interpolated, never interpreted as HTML from a teacher's template. */
@Component({
  selector: 'app-question-group',
  imports: [QuestionRenderer, AsyncPipe, MediaUrlPipe],
  template: `
    @if (format()?.sharedOptions) {
      <div class="shared-choice-bank" aria-label="Shared answer choices">
        @for (option of questions()[0]?.options; track option.id) {
          <p>
            <strong>{{ option.label }}.</strong> {{ option.text }}
          </p>
        }
      </div>
    }
    @if (!group().layout || group().layout === 'LIST') {
      @for (question of questions(); track question._id) {
        @if (format()?.sharedOptions) {
          <p class="matching-prompt">
            <strong>{{ question.numbers[0] }}.</strong> {{ question.content.text }}
          </p>
        }
        <app-question
          [compact]="!!format()?.sharedOptions"
          [question]="question"
          [answer]="answers()[question._id]"
          [readonly]="readonly()"
          (changed)="changed.emit({ id: question._id, answer: $event })"
        />
      }
    } @else if (group().layout === 'DIAGRAM') {
      <div class="labelled-diagram">
        <img
          [src]="group().content.imageUrls[0] | mediaUrl | async"
          alt="Map, plan or diagram to label"
        />
        @for (position of group().labelPositions; track position.questionId) {
          @if (byId(position.questionId); as question) {
            <div
              class="diagram-answer"
              [style.left]="'clamp(5.5rem, ' + position.x + '%, calc(100% - 5.5rem))'"
              [style.top]="'clamp(0px, ' + position.y + '%, calc(100% - 6rem))'"
            >
              <span class="diagram-number">{{ question.numbers[0] }}</span>
              <app-question
                [compact]="true"
                [readonly]="readonly()"
                [question]="question"
                [answer]="answers()[question._id]"
                (changed)="changed.emit({ id: question._id, answer: $event })"
              />
            </div>
          }
        }
      </div>
    } @else {
      <div
        class="completion-layout"
        [class.completion-table]="group().layout === 'TABLE'"
        [class.completion-flow]="group().layout === 'FLOW_CHART'"
        [attr.role]="group().layout === 'TABLE' ? 'table' : null"
      >
        @for (row of rows(); track $index) {
          <div class="completion-row" [attr.role]="group().layout === 'TABLE' ? 'row' : null">
            @for (cell of row; track $index) {
              <div class="completion-cell" [attr.role]="group().layout === 'TABLE' ? 'cell' : null">
                @for (part of parts(cell); track $index) {
                  @if (part.question; as question) {
                    <span class="inline-answer"
                      ><span class="gap-number">{{ question.numbers[0] }}.</span>
                      <app-question
                        [compact]="true"
                        [readonly]="readonly()"
                        [question]="question"
                        [answer]="answers()[question._id]"
                        (changed)="changed.emit({ id: question._id, answer: $event })"
                      />
                    </span>
                  } @else {
                    <span>{{ part.text }}</span>
                  }
                }
              </div>
            }
          </div>
        }
      </div>
    }
  `,
})
export class QuestionGroupRenderer {
  group = input.required<QuestionGroup>();
  answers = input<Record<string, Answer>>({});
  readonly = input(false);
  changed = output<{ id: string; answer: Answer }>();
  questions = computed(() => effectiveQuestions(this.group()));
  format = computed(() => questionFormat(this.group()));
  rows = computed(() =>
    (this.group().template ?? '')
      .split('\n')
      .map((row) => (this.group().layout === 'TABLE' ? row.split('|') : [row])),
  );
  byId(id: string) {
    return this.questions().find((question) => question._id === id);
  }
  parts(text: string): { text?: string; question?: Question }[] {
    return text.split(/(\[\d+\])/g).map((text) => {
      const slot = /^\[(\d+)\]$/.exec(text);
      const question =
        slot && this.questions().find((question) => question.numbers[0] === Number(slot[1]));
      return question ? { question } : { text };
    });
  }
}
