import { Injectable, signal } from '@angular/core';

/** Prevent navigation from destroying a recording before its audio has been saved. */
@Injectable({ providedIn: 'root' })
export class RecordingState {
  private active = signal(0);
  readonly pending = () => this.active() > 0;
  begin() {
    this.active.update((count) => count + 1);
  }
  end() {
    this.active.update((count) => Math.max(0, count - 1));
  }
}
