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
      <h1>Welcome back.</h1>
      <p class="login-intro">Your next step towards a higher band starts here.</p>
      <form (ngSubmit)="login()" #form="ngForm">
        <label class="field-label" for="email">Email address</label>
        <div class="input-icon">
          <app-icon name="mail" /><input
            id="email"
            name="email"
            type="email"
            [(ngModel)]="email"
            placeholder="you@example.com"
            required
            email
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
            Ask your teacher to help with your account. For this preview, use a demo account below.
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
      <div class="divider-label"><span>or explore the demo</span></div>
      <div class="demo-buttons">
        <button class="btn btn-secondary" (click)="demo('STUDENT')">
          <app-icon name="cap" />I'm a student</button
        ><button class="btn btn-secondary" (click)="demo('TEACHER')">
          <app-icon name="students" />I'm a teacher
        </button>
      </div>
      <p class="demo-note">
        Demo password: <code>Practice123!</code><br />student&#64;ielts.test ·
        teacher&#64;ielts.test
      </p>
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
      const prefix = this.auth.user()?.role === 'TEACHER' ? '/teacher/' : '/student/';
      await this.router.navigateByUrl(target?.startsWith(prefix) ? target : this.auth.home());
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
  async demo(role: 'TEACHER' | 'STUDENT') {
    this.email = role === 'TEACHER' ? 'teacher@ielts.test' : 'student@ielts.test';
    this.password = 'Practice123!';
    await this.login();
  }
}
