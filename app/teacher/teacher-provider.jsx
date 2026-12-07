'use client';
import Icon from '../../components/ui-icon';
import ThemedLoading from '../../components/themed-loading';
import {ThemeSidebarArt} from '../../components/theme-decoration';
import ThemeParticles from '../../components/theme-particles';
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
export function Status({ value }) { return <span className={'status-badge ' + String(value).toLowerCase()}><i/>{String(value).toLowerCase().replaceAll('_',' ').replace(/^./,letter=>letter.toUpperCase())}</span>; }
export function ConfirmDialog({ confirmation, close, confirm }) {
  useEffect(() => {
    if (!confirmation) return;
    const onKey = e => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmation, close]);
  if (!confirmation) return null;
  return <div className="dialog-shade"><section role="dialog" aria-modal="true" aria-labelledby="confirm-title" className="card confirm-dialog"><span className="dialog-icon"><Icon name="help"/></span>
    <h2 id="confirm-title">{confirmation.title}</h2><p>{confirmation.message}</p>
    <div className="actions"><button type="button" className="btn btn-secondary" onClick={close}>Cancel</button><button type="button" className="btn" onClick={confirm}>{confirmation.label}</button></div>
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
  if (!data) return error?<main className="public-home"><section className="card"><p role="alert">{error}</p><button className="btn" onClick={() => window.location.reload()}>Retry</button></section></main>:<ThemedLoading message="Loading your workspace…"/>;
  const links = [['/teacher/dashboard','Overview','dashboard'], ['/teacher/exams','Practice exams','exams'], ['/teacher/attempts','Learner sessions','attempts'], ['/teacher/settings','Theme settings','sparkles']];
  const pending = data.attempts.filter(a => a.status === 'SUBMITTED').length;
  return <TeacherContext.Provider value={{ ...data, refresh, perform, setNotice, confirm: setConfirmation }}>
    <div className="app-shell">
      {menu && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={()=>setMenu(false)}/>}
      <aside className={'sidebar' + (menu ? ' open' : '')}>
        <a className="brand" href="/teacher/dashboard"><span className="brand-mark"><Icon name="cap"/></span><span>IELTS <b>Practice</b><small>YOUR TEACHING WORKSPACE</small></span></a>
        <span className="nav-caption">YOUR WORKSPACE</span>
        <nav aria-label="Main navigation">{links.map(([href,label,icon]) => {const active=pathname===href||pathname.startsWith(href+'/');return <a key={href} href={href} className={active?'active':undefined} aria-current={active?'page':undefined} onClick={()=>setMenu(false)}><Icon name={icon}/>{label}{icon==='attempts'&&pending>0&&<span className="nav-count" aria-hidden="true">{pending}</span>}</a>;})}</nav>
        <div className="sidebar-bottom"><ThemeSidebarArt/><div className="sidebar-note"><span className="note-spark"><Icon name="sparkles"/></span><strong>Make practice personal.</strong><p>Create an exam. Export a private link. Review each learner session.</p></div><button className="sidebar-signout" onClick={signOut}><Icon name="logout"/>Sign out</button></div>
      </aside>
      <div className="app-main">
        <header className="topbar"><ThemeParticles/><div className="topbar-left"><button className="icon-button mobile-menu" aria-label="Open navigation" onClick={()=>setMenu(true)}><Icon name="menu"/></button><span className="breadcrumb">Teacher workspace <Icon name="chevron"/><strong>{links.find(([href])=>pathname===href||pathname.startsWith(href+'/'))?.[1]||'Overview'}</strong></span></div><div className="topbar-right"><span className="today">{new Date().toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}</span><span className="profile-group"><span className="avatar small" aria-hidden="true">{(data.user.fullName||data.user.username||"T").trim().split(/\s+/).slice(0,2).map(n=>n[0]?.toUpperCase()).join("")}</span><span className="profile-label"><strong>{data.user.fullName}</strong><small>{data.user.username}</small></span></span></div></header>
        <main id="main-content" className="page-container">
          {error && <p className="field-error" role="alert">{error}</p>}
          {notice && <p className="notice" role="status">{notice}</p>}
          {children}
        </main><footer className="app-footer"><span>IELTS Practice</span><span>Personal practice, thoughtful feedback.</span></footer>
      </div>
    </div>
    <ConfirmDialog confirmation={confirmation} close={close} confirm={() => { const action = confirmation?.action; close(); if (action) void action(); }} />
  </TeacherContext.Provider>;
}
