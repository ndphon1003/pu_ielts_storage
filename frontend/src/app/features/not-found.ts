import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyState } from '../shared/ui/empty-state';
@Component({
  selector: 'app-not-found',
  imports: [RouterLink, EmptyState],
  template:
    '<main class="page-container"><app-empty-state title="A little off the path" message="We couldn’t find that page. Let’s get you back to your journey."><a routerLink="/" class="btn btn-primary">Back to home</a></app-empty-state></main>',
})
export class NotFound {}
