'use client';
import Icon from '../../components/ui-icon';
import {LoadingSpinner} from '../../components/themed-loading';

import { useState } from 'react';
import { teacherReturnPath } from '../../server/routing.mjs';

export default function LoginForm() {
  const [show, setShow] = useState(false);
  const [help, setHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ login: String(fields.get('login')).trim(), password: String(fields.get('password')) }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || typeof body?.accessToken !== 'string' || !body.accessToken) {
        throw new Error(typeof body?.error === 'string' ? body.error : 'Could not sign in. Check your credentials.');
      }
      // Preserve the existing Angular teacher-session contract while its pages are migrated.
      localStorage.removeItem('ielts-jwt');
      sessionStorage.removeItem('ielts-jwt');
      (fields.has('remember') ? localStorage : sessionStorage).setItem('ielts-jwt', body.accessToken);
      const requested = new URLSearchParams(window.location.search).get('returnUrl');
      window.location.assign(teacherReturnPath(requested, window.location.origin));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not sign in.');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <label className="field-label" htmlFor="login">Username</label>
      <div className="input-icon"><Icon name="mail"/><input id="login" name="login" autoComplete="username" placeholder="Teacher username" required maxLength={254}/></div>
      <label className="field-label" htmlFor="password">Password</label>
      <div className="input-icon"><Icon name="lock"/>
        <input id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" required maxLength={1024} />
        <button type="button" className="icon-button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}><Icon name="eye"/></button>
      </div>
      <div className="login-options">
        <label className="checkbox-label"><input type="checkbox" name="remember" /> Remember me</label>
        <button type="button" className="text-button" onClick={() => setHelp(!help)}>Need help signing in?</button>
      </div>
      {help && <p className="info-note">Use the teacher account configured by the site owner. Students do not need to log in.</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
      <button type="submit" className="btn login-submit" disabled={busy}>{busy&&<LoadingSpinner/>}{busy ? 'Signing you in…' : 'Log in'}{!busy&&<Icon name="arrow"/>}</button>
    </form>
  );
}
