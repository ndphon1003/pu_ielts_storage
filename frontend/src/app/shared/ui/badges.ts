import { Component, input } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { Skill } from '../../core/models/practice';
import { Icon } from './icon';
@Component({
  selector: 'app-skill-badge',
  imports: [TitleCasePipe, Icon],
  template:
    '<span class="skill-badge" [class]="\'skill-badge \' + skill()"><app-icon [name]="skill()" />{{ skill() | titlecase }}</span>',
})
export class SkillBadge {
  skill = input.required<Skill>();
}
@Component({
  selector: 'app-status-badge',
  template:
    '<span [class]="\'status-badge \' + status().toLowerCase()"><i></i>{{ labels[status()] || status() }}</span>',
})
export class StatusBadge {
  status = input.required<string>();
  labels: Record<string, string> = {
    DRAFT: 'Draft',
    PUBLISHED: 'Published',
    ARCHIVED: 'Unpublished',
    IN_PROGRESS: 'In progress',
    SUBMITTED: 'Awaiting review',
    GRADED: 'Graded',
    INVITED: 'Not started',
    REVOKED: 'Revoked',
  };
}
