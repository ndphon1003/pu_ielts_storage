'use client';
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { teacherRequest, clearTeacherToken, teacherToken } from '../../lib/client-api.mjs';

const TeacherContext = createContext(null);
export const useTeacher = () => useContext(TeacherContext);
export const examTitle = (exams, id) => exams.find(e => e._id === id)?.title ?? 'Practice exam';
export const statusOf = attempt => attempt.revokedAt ? 'REVOKED' : attempt.status;
export function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(+date) ? '—' : date.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}
export function Status({ value }) { return <span className={'status-pill status-' + String(value).toLowerCase()}>{String(value).toLowerCase().replaceAll('_',' ').replace(/^./,letter=>letter.toUpperCase())}</span>; }
export function ConfirmDialog({ confirmation, close, confirm }) {
  useEffect(() => {
    if (!confirmation) return;
    const onKey = e => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmation, close]);
  if (!confirmation) return null;
  return <div className="dialog-shade"><section role="dialog" aria-modal="true" aria-labelledby="confirm-title" className="card confirm-dialog">
    <h2 id="confirm-title">{confirmation.title}</h2><p>{confirmation.message}</p>
    <div className="actions"><button type="button" onClick={close}>Cancel</button><button type="button" className="btn" onClick={confirm}>{confirmation.label}</button></div>
  </section></div>;
}
export default function TeacherProvider({ children }) {
  const pathname = usePathname();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [menu, setMenu] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const refresh = useCallback(async () => {
    const [identity, exams, attempts] = await Promise.all([teacherRequest('/auth/me'), teacherRequest('/exams'), teacherRequest('/attempts')]);
    setData({ user: identity.user, exams: exams.exams, attempts: attempts.attempts });
  }, []);
  useEffect(() => {
    let active = true;
    const redirect = () => window.location.replace('/login?returnUrl=' + encodeURIComponent(window.location.pathname + window.location.search));
    if (!teacherToken()) { redirect(); return; }
    refresh().catch(cause => {
      if (!active) return;
      if (cause.status === 401 || cause.status === 403) { clearTeacherToken(); redirect(); }
      else setError(cause.message);
    });
    return () => { active = false; };
  }, [refresh]);
  const close = useCallback(() => setConfirmation(null), []);
  const perform = async (fn, message) => {
    setError(''); setNotice('');
    try { await fn(); if (message) setNotice(message); return true; }
    catch (cause) {
      if (cause.status === 401) {
        clearTeacherToken();
        window.location.replace('/login?returnUrl=' + encodeURIComponent(window.location.pathname + window.location.search));
      }
      setError(cause.message); return false;
    }
  };
  const signOut = () => { clearTeacherToken(); window.location.replace('/login'); };
  if (!data) return <main className="public-home"><section className="card">{error ? <><p role="alert">{error}</p><button className="btn" onClick={() => window.location.reload()}>Retry</button></> : <p role="status">Loading your workspace…</p>}</section></main>;
  const links = [['/teacher/dashboard','Overview'], ['/teacher/exams','Practice exams'], ['/teacher/attempts','Learner sessions']];
  return <TeacherContext.Provider value={{ ...data, refresh, perform, setNotice, confirm: setConfirmation }}>
    <div className="teacher-shell">
      <aside className={'teacher-sidebar' + (menu ? ' is-open' : '')}>
        <a className="brand" href="/teacher/dashboard">IELTS <b>Practice</b></a>
        <nav aria-label="Main navigation">{links.map(([href, label]) => <a key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>{label}</a>)}</nav>
        <button className="text-button" onClick={signOut}>Sign out</button>
      </aside>
      <div className="teacher-main">
        <header className="teacher-topbar"><button className="mobile-menu" aria-label={menu ? 'Close navigation' : 'Open navigation'} onClick={() => setMenu(!menu)}>☰</button><span>Teacher workspace</span><strong>{data.user.fullName}</strong></header>
        <main id="main-content" className="teacher-content">
          {error && <p className="field-error" role="alert">{error}</p>}
          {notice && <p className="notice" role="status">{notice}</p>}
          {children}
        </main>
      </div>
    </div>
    <ConfirmDialog confirmation={confirmation} close={close} confirm={() => { const action = confirmation?.action; close(); if (action) void action(); }} />
  </TeacherContext.Provider>;
}
