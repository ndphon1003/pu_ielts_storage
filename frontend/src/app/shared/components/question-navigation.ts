import { Component, input, output } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { Answers, Skill, WorkspaceSection, hasAnswer } from '../../core/models/practice';
import { Icon } from '../ui/icon';
@Component({
  selector: 'app-question-navigation',
  imports: [Icon, TitleCasePipe],
  template: `<nav class="question-navigation" aria-label="Exam sections">
    @for (skill of skills(); track skill) {
      <div class="workspace-skill">
        <app-icon [name]="skill" /><strong>{{ skill | titlecase }}</strong>
      </div>
      @for (section of sections(); track section.id; let i = $index) {
        @if (section.skill === skill) {
          <button [class.active]="active() === i" (click)="selected.emit(i)">
            <span>{{ section.title }}</span
            ><small>{{ completed(section) }}/{{ section.questions.length }}</small>
            @if (completed(section) === section.questions.length && section.questions.length) {
              <app-icon name="check" />
            }
          </button>
        }
      }
    }
  </nav>`,
})
export class QuestionNavigation {
  sections = input.required<WorkspaceSection[]>();
  skills = input.required<Skill[]>();
  active = input(0);
  answers = input.required<Answers>();
  selected = output<number>();
  completed(section: WorkspaceSection) {
    return section.questions.filter((question) =>
      hasAnswer(this.answers()[section.skill][question._id]),
    ).length;
  }
}
