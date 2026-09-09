import { Component, input } from '@angular/core';
import { Icon } from '../ui/icon';
@Component({
  selector: 'app-exam-timer',
  imports: [Icon],
  template:
    '<span class="exam-timer" aria-label="Time spent"><app-icon name="clock" /><span>{{ formatted }}</span><small>elapsed</small></span>',
})
export class ExamTimer {
  seconds = input(0);
  get formatted() {
    const value = this.seconds();
    return [Math.floor(value / 3600), Math.floor((value % 3600) / 60), value % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
  }
}
