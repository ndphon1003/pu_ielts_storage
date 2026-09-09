import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../shared/ui/icon';
@Component({
  selector: 'app-auth-layout',
  imports: [RouterLink, Icon],
  template: `<div class="auth-layout">
    <div class="auth-story">
      <a class="brand" routerLink="/"
        ><span class="brand-mark"><app-icon name="cap" /></span
        ><span>IELTS <b>Practice</b></span></a
      >
      <div class="auth-story-content">
        <span class="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span>
        <h1>Small steps.<br />Real progress.<br /><span>Brighter futures.</span></h1>
        <p>A space to practise, get thoughtful feedback,<br />and grow with your teacher.</p>
        <img
          src="/images/study-illustration.svg"
          alt="An inviting study desk with books and a laptop"
        />
      </div>
      <span class="auth-footer">Better practice. Higher possibilities.</span>
    </div>
    <div id="main-content" class="auth-form-side">
      <a class="back-link" routerLink="/"><app-icon name="back" />Back to home</a><ng-content />
    </div>
  </div>`,
})
export class AuthLayout {}
