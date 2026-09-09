import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Exam, examSkills } from '../../core/models/practice';
import { Icon } from '../ui/icon';
import { SkillBadge } from '../ui/badges';
@Component({
  selector: 'app-exam-card',
  imports: [DatePipe, Icon, SkillBadge],
  template: ` <article class="exam-card">
    <div [class]="'exam-cover ' + exam().cover">
      <img [src]="'/images/' + exam().cover + '.svg'" alt="" /><span class="cover-label"
        >IELTS ACADEMIC</span
      ><span class="cover-number">{{
        exam().cover === 'mountains' ? '01' : exam().cover === 'forest' ? '02' : '03'
      }}</span>
    </div>
    <div class="exam-card-body">
      <div class="skill-list">
        @for (skill of skills(exam()); track skill) {
          <app-skill-badge [skill]="skill" />
        }
      </div>
      <h3>{{ exam().title }}</h3>
      <p>{{ exam().description }}</p>
      <div class="exam-card-footer">
        <span><app-icon name="calendar" />{{ exam().createdAt | date: 'MMM d, yyyy' }}</span
        ><button
          class="btn btn-small"
          [class.btn-primary]="action() === 'Start practice'"
          [class.btn-secondary]="action() !== 'Start practice'"
          (click)="selected.emit()"
        >
          {{ action() }}<app-icon name="arrow" />
        </button>
      </div>
    </div>
  </article>`,
})
export class ExamCard {
  exam = input.required<Exam>();
  action = input('Start practice');
  selected = output();
  skills = examSkills;
}
