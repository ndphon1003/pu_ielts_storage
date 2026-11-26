import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Learner } from '../core/models/practice';
import { GuestSessionService, InvitationInfo } from '../core/services/guest-session.service';
import { AuthLayout } from '../layouts/auth-layout';

@Component({
  selector: 'app-guest-entry',
  imports: [FormsModule, AuthLayout],
  template: `<app-auth-layout
    ><div class="login-card guest-entry">
      @if (loading()) {
        <p role="status">Opening your exam…</p>
      }
      @if (info(); as entry) {
        <span class="eyebrow">YOUR EXAM INVITATION</span>
        <h1>{{ entry.exam.title }}</h1>
        <p>{{ entry.exam.description }}</p>
        <p class="muted">{{ entry.exam.skills.join(' · ') }}</p>
        @if (!entry.invitation.claimed) {
          <p>
            Enter your details before starting. Your answers are saved automatically. Use this
            browser to resume your session.
          </p>
          <form #form="ngForm" (ngSubmit)="start()">
            <label class="field-label" for="learnerName">Full name</label
            ><input
              id="learnerName"
              name="fullName"
              [(ngModel)]="learner.fullName"
              required
              minlength="2"
              maxlength="120"
              autocomplete="name"
            /><label class="field-label" for="learnerEmail">Email</label
            ><input
              id="learnerEmail"
              name="email"
              type="email"
              [(ngModel)]="learner.email"
              required
              email
              maxlength="254"
              autocomplete="email"
            /><label class="field-label" for="learnerPhone">Phone (optional)</label
            ><input
              id="learnerPhone"
              name="phone"
              type="tel"
              [(ngModel)]="learner.phone"
              maxlength="40"
              autocomplete="tel"
            /><label class="field-label" for="learnerClass">Class (optional)</label
            ><input
              id="learnerClass"
              name="className"
              [(ngModel)]="learner.className"
              maxlength="120"
            /><button
              class="btn btn-primary login-submit"
              type="submit"
              [disabled]="form.invalid || busy()"
            >
              {{ busy() ? 'Starting…' : 'Start exam' }}
            </button>
          </form>
        } @else {
          <p>
            This link has already been used. Return to the same browser where you started, or ask
            your teacher for a new link.
          </p>
        }
      }
      @if (error()) {
        <p class="field-error" role="alert">{{ error() }}</p>
      }
    </div></app-auth-layout
  >`,
})
export class GuestEntry implements OnInit {
  private guest = inject(GuestSessionService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private token = this.route.snapshot.paramMap.get('token')!;
  info = signal<InvitationInfo | null>(null);
  loading = signal(true);
  busy = signal(false);
  error = signal('');
  learner: Learner = { fullName: '', email: '', phone: '', className: '' };
  async ngOnInit() {
    try {
      const info = await this.guest.invitation(this.token);
      this.info.set(info);
      if (
        this.guest.hasCredential(info.invitation.id) &&
        (await this.guest.restore(info.invitation.id))
      ) {
        await this.router.navigate(['/session', info.invitation.id]);
        return;
      }
      const pending = this.guest.pending(this.token);
      if (pending && info.invitation.claimed) {
        this.learner = pending.learner;
        await this.start();
      }
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.loading.set(false);
    }
  }
  async start() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const attempt = await this.guest.begin(this.token, this.learner);
      await this.router.navigate(['/session', attempt._id]);
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
@Component({
  selector: 'app-session-unavailable',
  imports: [AuthLayout, RouterLink],
  template:
    '<app-auth-layout><div class="login-card"><h1>Session unavailable.</h1><p>Open the original exam link in the browser where you started. If browser storage was cleared or access was revoked, ask your teacher for a new link.</p><a class="btn btn-secondary" routerLink="/">Back to home</a></div></app-auth-layout>',
})
export class SessionUnavailable {}
