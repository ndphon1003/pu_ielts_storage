import { Component, computed, inject } from '@angular/core';
import { DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PracticeService } from '../../core/services/practice.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { Exam, SKILLS, bandScore, examSkills } from '../../core/models/practice';
import { Icon } from '../../shared/ui/icon';
import { SkillBadge } from '../../shared/ui/badges';
import { EmptyState } from '../../shared/ui/empty-state';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Icon, DatePipe, DecimalPipe, TitleCasePipe, SkillBadge, EmptyState],
  template: ` <div class="page-heading">
      <div>
        <span class="eyebrow">{{
          teacher ? 'YOUR CLASSROOM, AT A GLANCE' : 'A FRESH START TO A GOOD DAY'
        }}</span>
        <h1>
          {{ teacher ? 'Hello, ' + firstName + '.' : 'Welcome back, ' + firstName + '.' }}
          <span class="greeting-wave">✦</span>
        </h1>
        <p>
          {{
            teacher
              ? 'A little guidance from you makes a world of difference.'
              : 'Keep showing up. Your next breakthrough is closer than you think.'
          }}
        </p>
      </div>
      <a class="btn btn-primary" [routerLink]="teacher ? '/teacher/exams/new' : '/student/exams'"
        ><app-icon [name]="teacher ? 'plus' : 'exams'" />{{
          teacher ? 'Create an exam' : 'Explore exams'
        }}<app-icon name="arrow"
      /></a>
    </div>
    <div class="stats-grid">
      @for (stat of stats(); track stat.label) {
        <div class="stat-card">
          <div>
            <span [class]="'stat-icon ' + stat.color"><app-icon [name]="stat.icon" /></span
            ><span class="stat-note">{{ stat.note }}</span>
          </div>
          <strong>{{ stat.value }}</strong
          ><span>{{ stat.label }}</span>
        </div>
      }
    </div>
    <div class="dashboard-columns">
      <div class="dashboard-primary">
        <section class="welcome-banner">
          <div>
            <span class="eyebrow">{{
              teacher ? 'GREAT TEACHING STARTS WITH CONNECTION' : 'YOUR JOURNEY. YOUR PACE.'
            }}</span>
            <h2>
              {{
                teacher
                  ? 'A little feedback.
A lasting difference.'
                  : 'A little practice.
A little closer.'
              }}
            </h2>
            <p>
              {{
                teacher
                  ? 'Your students have put in the work. Help them see their next step.'
                  : 'Make room for progress today. Pick up where you left off, or try something new.'
              }}
            </p>
            <a
              class="btn btn-primary"
              [routerLink]="teacher ? '/teacher/attempts' : '/student/exams'"
              >{{ teacher ? 'Review submissions' : 'Let’s practise' }}<app-icon name="arrow"
            /></a>
          </div>
          <img src="/images/study-illustration.svg" alt="A bright study desk" />
        </section>
        @if (teacher) {
          <div class="section-heading">
            <div>
              <h2>Ready for your feedback</h2>
              <p>A thoughtful word can make all the difference.</p>
            </div>
            <a class="text-link" routerLink="/teacher/attempts"
              >View all<app-icon name="arrow"
            /></a>
          </div>
          <div class="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Practice exam</th>
                  <th>Submitted</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (attempt of pending(); track attempt._id) {
                  <tr>
                    <td>
                      <div class="person-cell">
                        <span class="avatar small">{{
                          studentName(attempt.studentId).slice(0, 1)
                        }}</span
                        ><strong>{{ studentName(attempt.studentId) }}</strong>
                      </div>
                    </td>
                    <td>{{ examTitle(attempt.examId) }}</td>
                    <td class="muted">{{ attempt.submittedAt | date: 'MMM d' }}</td>
                    <td>
                      <a class="text-link" [routerLink]="['/teacher/attempts', attempt._id]"
                        >Review<app-icon name="arrow"
                      /></a>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4">
                      <app-empty-state
                        title="You're all caught up"
                        message="New student submissions will appear here."
                        icon="check"
                      />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <div class="section-heading">
            <div>
              <h2>Your next practice</h2>
              <p>A new opportunity to build your confidence.</p>
            </div>
            <a class="text-link" routerLink="/student/exams"
              >View all exams<app-icon name="arrow"
            /></a>
          </div>
          <div class="recent-exam-list">
            @for (exam of published().slice(0, 3); track exam._id) {
              <article class="recent-exam">
                <img [src]="'/images/' + exam.cover + '.svg'" alt="" />
                <div class="recent-exam-details">
                  <h3>{{ exam.title }}</h3>
                  <div class="skill-list">
                    @for (skill of skills(exam); track skill) {
                      <app-skill-badge [skill]="skill" />
                    }
                  </div>
                  <span class="muted small-text"
                    >Added {{ exam.createdAt | date: 'MMM d, yyyy' }}</span
                  >
                </div>
                <button class="btn btn-secondary btn-small" (click)="openExam(exam)">
                  {{ action(exam) }}<app-icon name="arrow" />
                </button>
              </article>
            }
          </div>
        }
      </div>
      <aside class="dashboard-aside">
        @if (!teacher) {
          <section class="card goal-card">
            <div class="section-heading">
              <span class="eyebrow">THE BIG PICTURE</span
              ><span class="goal-icon"><app-icon name="target" /></span>
            </div>
            <h3>Your next milestone</h3>
            <div class="goal-number">
              {{ auth.user()?.targetBand | number: '1.1-1' }}<span>target band</span>
            </div>
            <div class="goal-progress">
              <span
                [style.width.%]="((average() || 0) / (auth.user()?.targetBand || 7.5)) * 100"
              ></span>
            </div>
            <div class="goal-caption">
              <span>Current {{ average() ? (average() | number: '1.1-1') : '—' }}</span
              ><span>Keep going ↗</span>
            </div>
            <p>Every attempt is a step forward.<br />You've got this.</p>
            <a class="text-link" routerLink="/student/profile"
              >Update your goal<app-icon name="arrow"
            /></a>
          </section>
          <section class="card skill-snapshot">
            <h3>Your skill snapshot</h3>
            <p>From your published feedback</p>
            @for (skill of allSkills; track skill) {
              <div class="snapshot-row">
                <div>
                  <app-icon [name]="skill" /><span>{{ skill | titlecase }}</span
                  ><strong>{{
                    skillAverage(skill) ? (skillAverage(skill) | number: '1.1-1') : '—'
                  }}</strong>
                </div>
                <div class="mini-bar">
                  <span [class]="skill" [style.width.%]="(skillAverage(skill) / 9) * 100"></span>
                </div>
              </div>
            }
          </section>
        } @else {
          <section class="card goal-card">
            <span class="eyebrow">YOUR CLASSROOM</span>
            <h3>Small class. Big potential.</h3>
            <div class="class-avatars">
              @for (user of students().slice(0, 5); track user._id) {
                <span class="avatar">{{ user.fullName.slice(0, 1) }}</span>
              }
            </div>
            <p>
              {{ students().length }} students, each with a different story.<br />Help them write
              their next chapter.
            </p>
            <a class="text-link" routerLink="/teacher/students"
              >Meet your students<app-icon name="arrow"
            /></a>
          </section>
        }
        <section class="practice-note">
          <span>✦</span>
          <blockquote>
            “Success is the sum of small efforts, repeated day in and day out.”
          </blockquote>
          <small>A LITTLE REMINDER FOR TODAY</small>
        </section>
      </aside>
    </div>`,
})
export class Dashboard {
  auth = inject(AuthService);
  data = inject(PracticeService);
  private router = inject(Router);
  private feedback = inject(FeedbackService);
  skills = examSkills;
  allSkills = SKILLS;
  get teacher() {
    return this.auth.user()?.role === 'TEACHER';
  }
  get firstName() {
    return this.auth.user()?.fullName.split(' ')[0];
  }
  published = computed(() => this.data.exams().filter((exam) => exam.status === 'PUBLISHED'));
  ownAttempts = computed(() =>
    this.data.attempts().filter((attempt) => attempt.studentId === this.auth.user()?._id),
  );
  released = computed(() => this.ownAttempts().filter((attempt) => !!attempt.grading.releasedAt));
  average = computed(() => {
    const scores = this.released()
      .map(bandScore)
      .filter((score): score is number => score != null);
    return scores.length ? scores.reduce((a, b) => a + b) / scores.length : 0;
  });
  pending = computed(() =>
    this.data.attempts().filter((attempt) => attempt.status === 'SUBMITTED'),
  );
  students = computed(() => this.data.users().filter((user) => user.role === 'STUDENT'));
  stats = computed(() =>
    this.teacher
      ? [
          {
            label: 'Total exams',
            value: this.data.exams().length,
            icon: 'exams',
            color: 'blue',
            note: 'Your collection',
          },
          {
            label: 'Published exams',
            value: this.published().length,
            icon: 'globe',
            color: 'green',
            note: 'Ready to practise',
          },
          {
            label: 'Awaiting feedback',
            value: this.pending().length,
            icon: 'attempts',
            color: 'amber',
            note: 'Make a difference',
          },
          {
            label: 'Students',
            value: this.students().length,
            icon: 'students',
            color: 'violet',
            note: 'Growing together',
          },
        ]
      : [
          {
            label: 'Available exams',
            value: this.published().length,
            icon: 'exams',
            color: 'blue',
            note: 'Something new awaits',
          },
          {
            label: 'Completed attempts',
            value: this.ownAttempts().filter((attempt) => attempt.status !== 'IN_PROGRESS').length,
            icon: 'check',
            color: 'green',
            note: 'Keep it up!',
          },
          {
            label: 'Average band',
            value: this.average() ? this.average().toFixed(1) : '—',
            icon: 'chart',
            color: 'violet',
            note: 'From teacher feedback',
          },
          {
            label: 'In progress',
            value: this.ownAttempts().filter((attempt) => attempt.status === 'IN_PROGRESS').length,
            icon: 'clock',
            color: 'amber',
            note: 'Pick up where you left off',
          },
        ],
  );
  skillAverage(skill: string) {
    const values = this.released().flatMap((attempt) => {
      const value = attempt.grading.skillScores[skill as keyof typeof attempt.grading.skillScores];
      return typeof value === 'number' ? [value] : [];
    });
    return values.length ? values.reduce((a, b) => a + b) / values.length : 0;
  }
  studentName(id: string) {
    return this.data.users().find((user) => user._id === id)?.fullName ?? 'Student';
  }
  examTitle(id: string) {
    return this.data.exams().find((exam) => exam._id === id)?.title ?? 'Practice exam';
  }
  action(exam: Exam) {
    return this.ownAttempts().some(
      (attempt) => attempt.examId === exam._id && attempt.status === 'IN_PROGRESS',
    )
      ? 'Continue'
      : 'Start practice';
  }
  async openExam(exam: Exam) {
    try {
      const attempt = await this.data.startAttempt(exam._id, this.auth.user()!._id);
      await this.router.navigate(['/student/attempt', attempt._id]);
    } catch (error) {
      this.feedback.notify((error as Error).message, true);
    }
  }
}
