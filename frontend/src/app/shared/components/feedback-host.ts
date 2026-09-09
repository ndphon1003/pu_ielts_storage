import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { FeedbackService } from '../../core/services/feedback.service';
import { Icon } from '../ui/icon';
@Component({
  selector: 'app-feedback-host',
  imports: [Icon],
  template: ` @if (feedback.toast(); as toast) {
      <div class="toast" [class.error]="toast.error" role="status">
        <app-icon [name]="toast.error ? 'help' : 'check'" />{{ toast.message
        }}<button
          class="icon-button"
          aria-label="Dismiss notification"
          (click)="feedback.toast.set(null)"
        >
          <app-icon name="close" />
        </button>
      </div>
    }
    <dialog #dialog class="confirm-dialog" (cancel)="cancel($event)">
      @if (feedback.confirmation(); as confirm) {
        <span class="dialog-icon"><app-icon [name]="confirm.danger ? 'trash' : 'help'" /></span>
        <h2>{{ confirm.title }}</h2>
        <p>{{ confirm.message }}</p>
        <div class="dialog-actions">
          <button class="btn btn-secondary" (click)="feedback.respond(false)">Cancel</button
          ><button
            class="btn"
            [class.btn-danger]="confirm.danger"
            [class.btn-primary]="!confirm.danger"
            (click)="feedback.respond(true)"
          >
            {{ confirm.label }}
          </button>
        </div>
      }
    </dialog>`,
})
export class FeedbackHost {
  readonly feedback = inject(FeedbackService);
  private dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  constructor() {
    effect(() => {
      const el = this.dialog()?.nativeElement;
      if (!el || typeof el.showModal !== 'function') return;
      if (this.feedback.confirmation() && !el.open) el.showModal();
      else if (!this.feedback.confirmation() && el.open) el.close();
    });
  }
  cancel(event: Event) {
    event.preventDefault();
    this.feedback.respond(false);
  }
}
