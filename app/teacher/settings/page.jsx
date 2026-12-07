'use client';
import {useState} from 'react';
import ThemedLoading,{LoadingSpinner} from '../../../components/themed-loading';
import ChristmasBanner from '../../../components/christmas-banner';
import Icon from '../../../components/ui-icon';
import {useSiteTheme} from '../../../components/site-theme-provider';
import {SITE_THEMES} from '../../../lib/site-themes.mjs';
import {useTeacher} from '../teacher-provider';
function ThemeArtwork({symbol}){
 return <svg viewBox="0 0 80 64" className="theme-artwork" fill="none" aria-hidden="true">
 {symbol==='tree'?<><path d="M40 8 20 31h10L14 48h52L50 31h10L40 8Z" fill="var(--sample-primary)"/><path d="M36 48h8v9h-8z" fill="#80543b"/><path d="m40 2 2 4 5 1-4 3 1 5-4-2-4 2 1-5-4-3 5-1z" fill="#d2a448"/><circle cx="30" cy="36" r="3" fill="var(--sample-accent)"/><circle cx="48" cy="42" r="3" fill="#e7b650"/><circle cx="42" cy="25" r="3" fill="var(--sample-accent)"/></>:symbol==='pumpkin'?<><path d="M40 18q-2-8 7-10" stroke="#61733e" strokeWidth="5" strokeLinecap="round"/><ellipse cx="40" cy="36" rx="28" ry="20" fill="#df8431"/><ellipse cx="40" cy="36" rx="16" ry="20" fill="#f3a347"/><path d="m25 31 8-8 6 9zm16 1 6-9 8 8zM27 41q13 12 26 0l-6 1-3-3-5 5-5-4z" fill="#51303a"/></>:<><rect x="13" y="13" width="54" height="42" rx="7" fill="var(--sample-soft)" stroke="var(--sample-primary)" strokeWidth="2"/><path d="M40 23q-11-5-19-1v23q10-3 19 2 9-5 19-2V22q-8-4-19 1Zm0 0v24" stroke="var(--sample-primary)" strokeWidth="2.5" strokeLinejoin="round"/></>}
 </svg>;
}
export default function ThemeSettings(){
 const {theme,loaded,error,refresh,saveTheme}=useSiteTheme(),{perform}=useTeacher();
 const [selected,setSelected]=useState(null),[busy,setBusy]=useState(false);
 const choice=selected??theme;
 async function apply(){
  if(busy||choice===theme)return;
  setBusy(true);
  try{const ok=await perform(async()=>{await saveTheme(choice);},'Website theme updated for everyone.');if(ok)setSelected(null);}
  finally{setBusy(false);}
 }
 return <>
 <div className="page-heading theme-page-heading"><div><span className="eyebrow">WORKSPACE APPEARANCE</span><h1>Theme settings<span className="title-dot">.</span></h1><p>Choose the appearance of the entire IELTS Practice website.</p></div><div className="theme-header-actions"><button type="button" className="btn btn-secondary" disabled={busy||choice===theme} onClick={()=>setSelected(null)}>Cancel changes</button><button type="button" className="btn" disabled={busy||!loaded||choice===theme} onClick={apply}>{busy?<LoadingSpinner/>:<Icon name="check"/>}{busy?'Applying…':'Apply theme'}</button></div></div>
 <ChristmasBanner/>
 <div className="theme-settings-layout"><section className="card theme-settings-panel">
  <div className="theme-settings-heading"><div><h2>Website theme</h2><p>Applies to every teacher and learner page, including exams and results.</p></div><span className="theme-current"><Icon name="check"/> Active: {SITE_THEMES.find(t=>t.id===theme)?.name}</span></div>
  {error&&<p role="alert" className="field-error">{error} <button className="text-button" onClick={refresh}>Retry</button></p>}
  {!loaded?<ThemedLoading inline message="Loading appearance…"/>:<div className="theme-grid" role="radiogroup" aria-label="Website theme">{SITE_THEMES.map(t=><label key={t.id} className={'theme-option '+(choice===t.id?'selected':'')} style={{'--sample-primary':t.primary,'--sample-accent':t.accent,'--sample-bg':t.background,'--sample-soft':t.soft,'--sample-ink':t.ink}}>
   <input type="radio" name="site-theme" value={t.id} checked={choice===t.id} onChange={()=>setSelected(t.id)} disabled={busy}/>
   <div className={'theme-preview theme-preview-'+t.id}><div className="theme-preview-nav"><i/><i/><i/></div><div className="theme-preview-body"><div className="theme-preview-sidebar"><i/><i/><i/></div><div className="theme-preview-main"><div className="theme-preview-title">IELTS Practice</div>{t.id==='christmas'?<img className="theme-scene-thumbnail" src="/themes/christmas/winter-night.svg" alt="" aria-hidden="true"/>:<ThemeArtwork symbol={t.symbol}/>}<div className="theme-preview-line"/><div className="theme-preview-button">Start practice</div></div></div></div>
   <div className="theme-option-copy"><div><strong>{t.name}</strong>{theme===t.id&&<small>Active</small>}</div><p>{t.description}</p><span className="theme-swatches"><i/><i/><i/></span></div>
  </label>)}</div>}
  <div className="theme-settings-note"><Icon name="help"/><p>Seasonal decorations are static and kept away from exam content. All learners receive the selected theme automatically; answers and scores are unaffected.</p></div>
 </section>
  <div className={'card theme-live-preview theme-live-'+choice} style={{'--sample-primary':SITE_THEMES.find(t=>t.id===choice).primary,'--sample-bg':SITE_THEMES.find(t=>t.id===choice).background,'--sample-ink':SITE_THEMES.find(t=>t.id===choice).ink}}><div><h3>Live preview</h3><p>Preview the selected theme before applying it to everyone.</p></div><div className="theme-demo"><div className="theme-demo-header">IELTS Practice <span>Teacher workspace</span></div><div className="theme-demo-body"><div className="theme-demo-sidebar"><span>Overview</span><strong>Practice exams</strong><span>Learner sessions</span></div><div className="theme-demo-content"><span>YOUR PRACTICE</span><strong>Ready to practise?</strong>{choice==='christmas'&&<img className="theme-demo-art" src="/themes/christmas/winter-night.svg" alt=""/>}<p>Reading · 40 questions</p><span className="theme-demo-action">Start practice</span></div></div></div></div>
 </div></>;
}
