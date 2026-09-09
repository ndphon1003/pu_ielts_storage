import { Component, input } from '@angular/core';
import { Icon } from './icon';
@Component({
  selector: 'app-empty-state',
  imports: [Icon],
  template:
    '<div class="empty-state"><span class="empty-icon"><app-icon [name]="icon()" /></span><h3>{{ title() }}</h3><p>{{ message() }}</p><ng-content /></div>',
})
export class EmptyState {
  title = input('Nothing here just yet');
  message = input('Your next step starts here.');
  icon = input('exams');
}
@Component({
  selector: 'app-loading-state',
  template:
    '<div class="empty-state" role="status"><span class="spinner"></span><p>{{ label() }}</p></div>',
})
export class LoadingState {
  label = input('Getting everything ready…');
}
