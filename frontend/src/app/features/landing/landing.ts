import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/ui/icon';
@Component({
  selector: 'app-landing',
  imports: [RouterLink, Icon],
  template: ` <div class="landing">
    <header class="landing-nav">
      <a class="brand" routerLink="/"
        ><span class="brand-mark"><app-icon name="cap" /></span
        ><span>IELTS <b>Practice</b></span></a
      >
      <nav aria-label="Home navigation">
        <a href="#how-it-works">How it works</a><a href="#skills">Our approach</a
        ><a href="#teachers">For teachers</a>
      </nav>
      <a class="btn btn-secondary" routerLink="/login">Log in<app-icon name="arrow" /></a>
    </header>
    <main id="main-content">
      <section class="landing-hero">
        <div class="hero-copy">
          <span class="pill-label"><span></span>A SMALL CLASS. A WORLD OF POSSIBILITIES.</span>
          <h1>Practice IELTS.<br />Grow with<br /><span>your teacher.</span></h1>
          <p>
            Your goals are personal. Your practice should be too. <br />
            Build confidence in all four skills with meaningful feedback<br class="desktop-only" />
            from someone who knows your journey.
          </p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-large" routerLink="/login"
              >Start your journey<app-icon name="arrow" /></a
            ><a class="text-link" href="#how-it-works"
              ><span class="circle-play"><app-icon name="play" /></span>See how it works</a
            >
          </div>
          <div class="hero-trust">
            <div class="avatar-stack">
              <span>AM</span><span>MN</span><span>EC</span><span>SP</span>
            </div>
            <div>
              <span class="little-stars">★★★★★</span>
              <p>Small steps. Shared success.</p>
            </div>
          </div>
        </div>
        <div class="hero-art">
          <span class="art-orbit orbit-one"></span><span class="art-orbit orbit-two"></span
          ><img
            src="/images/study-illustration.svg"
            alt="A sunny study space with a laptop, books, and a plant"
          />
          <div class="floating-card feedback-float">
            <span class="float-icon"><app-icon name="check" /></span>
            <div>
              <strong>A little better, every day</strong
              ><small>Personal feedback. Real progress.</small>
            </div>
          </div>
          <div class="floating-card target-float">
            <app-icon name="target" />
            <div>
              <small>YOUR NEXT GOAL</small><strong>Band 7.5 <span>↗</span></strong>
            </div>
          </div>
          <span class="art-label">YOUR FUTURE IS LOOKING BRIGHT.</span>
        </div>
      </section>
      <section class="landing-skills" id="skills">
        <div class="section-intro">
          <span class="eyebrow">FOUR SKILLS. ONE CONFIDENT YOU.</span>
          <h2>A little practice goes a long way.</h2>
          <p>Everything you need to build your English, all in one thoughtful space.</p>
        </div>
        <div class="landing-skill-grid">
          @for (skill of skillCards; track skill.name) {
            <a class="landing-skill-card" routerLink="/login"
              ><span [class]="'skill-icon ' + skill.icon"><app-icon [name]="skill.icon" /></span>
              <h3>{{ skill.name }}</h3>
              <p>{{ skill.description }}</p>
              <span class="skill-explore">Let's practise<app-icon name="arrow" /></span
            ></a>
          }
        </div>
      </section>
      <section class="how-section" id="how-it-works">
        <div>
          <span class="eyebrow">A SIMPLE RHYTHM FOR REAL PROGRESS</span>
          <h2>Practise. Reflect.<br />Come back stronger.</h2>
          <p>No complicated systems. Just you, your teacher,<br />and a clear next step.</p>
          <a class="btn btn-primary" routerLink="/login"
            >Find your next step<app-icon name="arrow"
          /></a>
        </div>
        <div class="how-steps">
          @for (step of steps; track step.title; let i = $index) {
            <div>
              <span>0{{ i + 1 }}</span>
              <section>
                <h3>{{ step.title }}</h3>
                <p>{{ step.description }}</p>
              </section>
            </div>
          }
        </div>
      </section>
      <section class="teacher-callout" id="teachers">
        <span class="callout-icon"><app-icon name="students" /></span>
        <div>
          <span class="eyebrow">FOR THE TEACHERS WHO MAKE A DIFFERENCE</span>
          <h2>More time for teaching.<br />More room for progress.</h2>
          <p>
            Create practice that fits your students. Review their work,<br />share thoughtful
            feedback, and celebrate every step forward.
          </p>
        </div>
        <a class="btn btn-primary btn-large" routerLink="/login"
          >Explore your classroom<app-icon name="arrow"
        /></a>
      </section>
    </main>
    <footer class="landing-footer">
      <a class="brand" routerLink="/"
        ><app-icon name="cap" /><span>IELTS <b>Practice</b></span></a
      >
      <p>Better practice. Brighter possibilities.</p>
      <span>© 2026 IELTS Practice</span>
    </footer>
  </div>`,
})
export class Landing {
  skillCards = [
    {
      name: 'Listening',
      icon: 'listening',
      description: 'Tune in, catch the details, and understand with confidence.',
    },
    {
      name: 'Reading',
      icon: 'reading',
      description: 'Explore new ideas and learn to read between the lines.',
    },
    {
      name: 'Writing',
      icon: 'writing',
      description: 'Find the right words to express your brightest ideas.',
    },
    {
      name: 'Speaking',
      icon: 'speaking',
      description: 'Find your voice and share your story with the world.',
    },
  ];
  steps = [
    {
      title: 'Your teacher sets the direction',
      description: 'Thoughtfully chosen practice, made for your class and your goals.',
    },
    {
      title: 'You put your skills into practice',
      description: 'Work at your pace, save your progress, and submit when you are ready.',
    },
    {
      title: 'Personal feedback moves you forward',
      description: 'Understand your strengths and discover exactly what to work on next.',
    },
  ];
}
