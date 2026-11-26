import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AuthLayout } from '../../layouts/auth-layout';
import { Icon } from '../../shared/ui/icon';
@Component({
  selector: 'app-login',
  imports: [FormsModule, AuthLayout, Icon],
  template: ` <app-auth-layout
    ><div class="login-card">
      <span class="login-emblem"><app-icon name="cap" /></span
      ><span class="eyebrow">LET'S KEEP GROWING</span>
      <h1>Teacher login.</h1>
      <p class="login-intro">
        Manage your exams and learner sessions. Students enter through their exam link.
      </p>
      <form (ngSubmit)="login()" #form="ngForm">
        <label class="field-label" for="email">Username</label>
        <div class="input-icon">
          <app-icon name="mail" /><input
            id="email"
            name="email"
            type="text"
            [(ngModel)]="email"
            placeholder="Teacher username"
            required
            autocomplete="username"
          />
        </div>
        <label class="field-label" for="password">Password</label>
        <div class="input-icon">
          <app-icon name="lock" /><input
            id="password"
            name="password"
            [type]="show() ? 'text' : 'password'"
            [(ngModel)]="password"
            placeholder="Enter your password"
            required
            autocomplete="current-password"
          /><button
            type="button"
            class="icon-button"
            [attr.aria-label]="show() ? 'Hide password' : 'Show password'"
            (click)="show.set(!show())"
          >
            <app-icon name="eye" />
          </button>
        </div>
        <div class="login-options">
          <label class="checkbox-label"
            ><input type="checkbox" name="remember" [(ngModel)]="remember" />Remember me</label
          ><button type="button" class="text-button" (click)="help.set(!help())">
            Need help signing in?
          </button>
        </div>
        @if (help()) {
          <p class="info-note">
            Use the teacher account configured by the site owner. Students do not need to log in.
          </p>
        }
        @if (error()) {
          <p class="field-error" role="alert">{{ error() }}</p>
        }
        <button
          class="btn btn-primary login-submit"
          type="submit"
          [disabled]="form.invalid || busy()"
        >
          {{ busy() ? 'Signing you in…' : 'Log in' }}<app-icon name="arrow" />
        </button>
      </form>
      <p class="login-footnote"><app-icon name="lock" />Your own space to learn and improve.</p>
    </div></app-auth-layout
  >`,
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  email = '';
  password = '';
  remember = false;
  show = signal(false);
  busy = signal(false);
  error = signal('');
  help = signal(false);
  async login() {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.login(this.email, this.password, this.remember);
      const target = this.route.snapshot.queryParamMap.get('returnUrl');
      const prefix = '/teacher/';
      await this.router.navigateByUrl(target?.startsWith(prefix) ? target : this.auth.home());
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
