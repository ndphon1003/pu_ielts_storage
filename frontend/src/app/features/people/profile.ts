import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { PracticeService } from '../../core/services/practice.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { Icon } from '../../shared/ui/icon';
@Component({
  selector: 'app-profile',
  imports: [FormsModule, DatePipe, Icon],
  template: `<div class="page-heading">
      <div>
        <span class="eyebrow">YOUR OWN CORNER</span>
        <h1>My profile<span class="title-dot">.</span></h1>
        <p>A little about you and where you want to go.</p>
      </div>
    </div>
    <div class="profile-grid">
      <section class="card profile-summary">
        <span class="avatar extra-large">{{ user.fullName.slice(0, 1) }}</span>
        <h2>{{ auth.user()?.fullName }}</h2>
        <span class="status-badge published">{{
          user.role === 'TEACHER' ? 'Teacher' : 'Student'
        }}</span>
        <p>
          Part of the journey since<br /><strong>{{ user.joinedAt | date: 'MMMM yyyy' }}</strong>
        </p>
        <img src="/images/study-illustration.svg" alt="Books and a bright study space" />
      </section>
      <form class="card profile-form" (ngSubmit)="save()" #form="ngForm">
        <h2>The basics</h2>
        <p>Keep your information up to date.</p>
        <label class="field-label" for="fullName">Full name</label
        ><input
          id="fullName"
          name="fullName"
          [(ngModel)]="user.fullName"
          required
          minlength="2"
        /><label class="field-label" for="profileEmail">Email address</label
        ><input id="profileEmail" [value]="user.email" disabled /><small class="muted"
          >Your teacher manages the email address linked to your account.</small
        >
        @if (user.role === 'STUDENT') {
          <div class="info-divider"></div>
          <h2>Something to aim for</h2>
          <p>Set a target that inspires you to keep going.</p>
          <label class="field-label" for="target">My target IELTS band</label
          ><select id="target" name="target" [(ngModel)]="user.targetBand">
            @for (band of bands; track band) {
              <option [ngValue]="band">Band {{ band.toFixed(1) }}</option>
            }
          </select>
        }
        <div class="profile-save">
          <button class="btn btn-primary" type="submit" [disabled]="form.invalid || saving()">
            <app-icon name="check" />{{ saving() ? 'Saving…' : 'Save changes' }}
          </button>
        </div>
      </form>
    </div>`,
})
export class Profile {
  auth = inject(AuthService);
  private data = inject(PracticeService);
  private feedback = inject(FeedbackService);
  user = { ...this.auth.user()! };
  saving = signal(false);
  bands = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];
  async save() {
    if (!this.user.fullName.trim()) return;
    this.saving.set(true);
    try {
      await this.data.saveUser({ ...this.user, fullName: this.user.fullName.trim() });
      this.feedback.notify('Profile updated. Your next chapter is looking good.');
    } catch (error) {
      this.feedback.notify((error as Error).message, true);
    } finally {
      this.saving.set(false);
    }
  }
}
