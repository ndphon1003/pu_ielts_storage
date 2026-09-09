import { Injectable, signal } from '@angular/core';
@Injectable({ providedIn: 'root' })
export class FeedbackService {
  readonly toast = signal<{ message: string; error: boolean } | null>(null);
  readonly confirmation = signal<{
    title: string;
    message: string;
    label: string;
    danger: boolean;
  } | null>(null);
  private resolve?: (value: boolean) => void;
  private timeout?: ReturnType<typeof setTimeout>;
  notify(message: string, error = false) {
    clearTimeout(this.timeout);
    this.toast.set({ message, error });
    this.timeout = setTimeout(() => this.toast.set(null), 4500);
  }
  confirm(title: string, message: string, label = 'Confirm', danger = false): Promise<boolean> {
    this.resolve?.(false);
    this.confirmation.set({ title, message, label, danger });
    return new Promise((resolve) => (this.resolve = resolve));
  }
  respond(value: boolean) {
    this.confirmation.set(null);
    this.resolve?.(value);
    this.resolve = undefined;
  }
}
