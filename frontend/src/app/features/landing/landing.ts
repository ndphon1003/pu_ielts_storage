import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
@Component({
  selector: 'app-landing',
  imports: [RouterLink],
  template:
    '<main id="main-content" class="public-home"><section class="card public-intro"><img src="/images/study-illustration.svg" alt="A welcoming study desk" /><span class="eyebrow">PERSONAL IELTS PRACTICE</span><h1>Practice IELTS.<br />Grow with your teacher.</h1><p>Students: open the exam link sent by your teacher and enter your details to start. No account is needed.</p><a class="btn btn-primary" routerLink="/login">Teacher login</a></section></main>',
})
export class Landing {}
