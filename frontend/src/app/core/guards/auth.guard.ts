import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { GuestSessionService } from '../services/guest-session.service';
import { PracticeService } from '../services/practice.service';

export const roleGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return (await auth.ensureSession())
    ? true
    : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};
export const guestSessionGuard: CanActivateFn = async (route) => {
  const guest = inject(GuestSessionService);
  const router = inject(Router);
  const data = inject(PracticeService);
  const id = route.paramMap.get('id')!;
  if (!(await guest.restore(id))) return router.parseUrl('/session-unavailable');
  const attempt = data.attempts().find((item) => item._id === id)!;
  if (attempt.status !== 'IN_PROGRESS' && !route.data['result'])
    return router.createUrlTree(['/session', id, 'results']);
  if (attempt.status === 'IN_PROGRESS' && route.data['result'])
    return router.createUrlTree(['/session', id]);
  return true;
};
