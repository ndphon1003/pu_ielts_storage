import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AsyncPipe } from '@angular/common';
import { Answer, Question } from '../../core/models/practice';
import { MediaUrlPipe } from '../../core/services/media.service';
import { AudioPlayer, AudioRecorder } from './media-components';
@Component({
  selector: 'app-question',
  imports: [FormsModule, AsyncPipe, MediaUrlPipe, AudioRecorder, AudioPlayer],
  template: ` <div
    [id]="'question-' + question()._id"
    class="question"
    [class.compact-question]="compact()"
    [class.essay-question]="question().type === 'ESSAY'"
  >
    @if (question().type !== 'ESSAY' && !compact()) {
      <div class="question-label">
        <span class="question-number">{{ question().numbers.join('–') }}</span
        ><label [for]="question()._id">{{ question().content.text }}</label>
      </div>
    }
    @for (image of question().content.imageUrls; track image) {
      <img class="question-image" [src]="image | mediaUrl | async" alt="Question illustration" />
    }
    @for (audio of question().content.audioUrls; track audio) {
      <app-audio-player [src]="audio" label="Question audio" />
    }
    @switch (question().type) {
      @case ('TEXT') {
        <input
          class="answer-input"
          [id]="question()._id"
          [attr.aria-label]="'Answer ' + question().numbers.join('-')"
          [readOnly]="readonly()"
          [ngModel]="answer()?.text || ''"
          (ngModelChange)="changed.emit({ text: $event })"
          placeholder="Your answer"
          autocomplete="off"
        />
        @if (question().wordLimit) {
          <small [class.field-error]="words > question().wordLimit!"
            >{{ words }}/{{ question().wordLimit }} words</small
          >
        }
      }
      @case ('SINGLE_CHOICE') {
        @if (compact()) {
          <select
            [id]="question()._id"
            [attr.aria-label]="'Answer ' + question().numbers[0]"
            [disabled]="readonly()"
            [ngModel]="answer()?.selectedOptionIds?.[0] || ''"
            (ngModelChange)="changed.emit({ selectedOptionIds: $event ? [$event] : [] })"
          >
            <option value="">{{ question().numbers[0] }}. Choose</option>
            @for (option of question().options; track option.id) {
              <option [value]="option.id">
                {{ option.label }}{{ option.text ? ' · ' + option.text : '' }}
              </option>
            }
          </select>
        } @else {
          <div class="choice-options">
            @for (option of question().options; track option.id) {
              <label
                class="choice"
                [class.selected]="answer()?.selectedOptionIds?.includes(option.id)"
                ><input
                  type="radio"
                  [disabled]="readonly()"
                  [name]="question()._id"
                  [value]="option.id"
                  [checked]="answer()?.selectedOptionIds?.includes(option.id)"
                  (change)="changed.emit({ selectedOptionIds: [option.id] })"
                /><span>{{ option.label }}{{ option.text ? ' · ' + option.text : '' }}</span></label
              >
            }
          </div>
        }
      }
      @case ('MULTIPLE_CHOICE') {
        <div class="choice-options">
          @for (option of question().options; track option.id) {
            <label
              class="choice"
              [class.selected]="answer()?.selectedOptionIds?.includes(option.id)"
              ><input
                type="checkbox"
                [disabled]="
                  readonly() ||
                  (!answer()?.selectedOptionIds?.includes(option.id) &&
                    (answer()?.selectedOptionIds?.length || 0) >=
                      (question().requiredSelections || 2))
                "
                [checked]="answer()?.selectedOptionIds?.includes(option.id)"
                (change)="toggle(option.id)"
              /><span>{{ option.label }}{{ option.text ? ' · ' + option.text : '' }}</span></label
            >
          }
        </div>
        <small class="muted">Choose {{ question().requiredSelections || 2 }} answers.</small>
      }
      @case ('ESSAY') {
        <div class="writing-editor">
          <div class="editor-toolbar">
            <span>Write your response</span><span>Plain text · saved as you write</span>
          </div>
          <textarea
            [id]="question()._id"
            [attr.aria-label]="'Writing response for Task ' + question().numbers[0]"
            [ngModel]="answer()?.text || ''"
            (ngModelChange)="changed.emit({ text: $event })"
            placeholder="Start writing here. Take a moment to organise your ideas…"
          ></textarea>
          <div class="editor-footer">
            <span>Make every word count.</span><strong>{{ words }} words</strong>
          </div>
        </div>
      }
      @case ('AUDIO') {
        <app-audio-recorder
          [value]="answer()?.audioUrl || ''"
          [preparationSeconds]="question().preparationSeconds || 0"
          [limitSeconds]="question().recordingLimitSeconds || 300"
          (changed)="changed.emit($event)"
        />
      }
    }
  </div>`,
})
export class QuestionRenderer {
  question = input.required<Question>();
  answer = input<Answer>();
  changed = output<Answer>();
  compact = input(false);
  readonly = input(false);
  get words() {
    return this.answer()?.text?.trim().split(/\s+/).filter(Boolean).length ?? 0;
  }
  toggle(id: string) {
    const selected = this.answer()?.selectedOptionIds ?? [];
    if (!selected.includes(id) && selected.length >= (this.question().requiredSelections || 2))
      return;
    this.changed.emit({
      selectedOptionIds: selected.includes(id)
        ? selected.filter((item) => item !== id)
        : [...selected, id],
    });
  }
}
