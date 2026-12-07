'use client';
import {useState} from 'react';
import ThemedLoading,{LoadingSpinner} from '../../../components/themed-loading';
import {ThemeBanner} from '../../../components/theme-decoration';
import Icon from '../../../components/ui-icon';
import {useSiteTheme} from '../../../components/site-theme-provider';
import {SITE_THEMES,resolveTheme,previewStyle} from '../../../lib/site-themes.mjs';
import {useTeacher} from '../teacher-provider';
export default function ThemeSettings(){
 const {theme,loaded,error,refresh,saveTheme}=useSiteTheme(),{perform}=useTeacher();
 const [selected,setSelected]=useState(null),[busy,setBusy]=useState(false);
 const choice=selected??theme;
 const preview=resolveTheme(choice);
 async function apply(){
  if(busy||choice===theme)return;
  setBusy(true);
  try{const ok=await perform(async()=>{await saveTheme(choice);},'Website theme updated for everyone.');if(ok)setSelected(null);}
  finally{setBusy(false);}
 }
 return <>
 <div className="page-heading theme-page-heading"><div><span className="eyebrow">WORKSPACE APPEARANCE</span><h1>Theme settings<span className="title-dot">.</span></h1><p>Choose the appearance of the entire IELTS Practice website.</p></div><div className="theme-header-actions"><button type="button" className="btn btn-secondary" disabled={busy||choice===theme} onClick={()=>setSelected(null)}>Cancel changes</button><button type="button" className="btn" disabled={busy||!loaded||choice===theme} onClick={apply}>{busy?<LoadingSpinner/>:<Icon name="check"/>}{busy?'Applying…':'Apply theme'}</button></div></div>
 <ThemeBanner/>
 <div className="theme-settings-layout"><section className="card theme-settings-panel">
  <div className="theme-settings-heading"><div><h2>Website theme</h2><p>Applies to every teacher and learner page, including exams and results.</p></div><span className="theme-current"><Icon name="check"/> Active: {SITE_THEMES.find(t=>t.id===theme)?.name}</span></div>
  {error&&<p role="alert" className="field-error">{error} <button className="text-button" onClick={refresh}>Retry</button></p>}
  {!loaded?<ThemedLoading inline message="Loading appearance…"/>:<div className="theme-grid" role="radiogroup" aria-label="Website theme">{SITE_THEMES.map(t=><label key={t.id} className={'theme-option '+(choice===t.id?'selected':'')} style={previewStyle(t.id)}>
   <input type="radio" name="site-theme" value={t.id} checked={choice===t.id} onChange={()=>setSelected(t.id)} disabled={busy}/>
   <div className="theme-preview" data-preview-theme={t.id} data-preview-layout={t.layout}><div className="theme-preview-nav"><i/><i/><i/></div><div className="theme-preview-body"><div className="theme-preview-sidebar"><i/><i/><i/></div><div className="theme-preview-main"><div className="theme-preview-title">IELTS Practice</div>{t.assets.preview&&<img className={t.assets.hero?'theme-scene-thumbnail':'theme-artwork'} src={t.assets.preview} alt="" aria-hidden="true"/>}<div className="theme-preview-line"/><div className="theme-preview-button">Start practice</div></div></div></div>
   <div className="theme-option-copy"><div><strong>{t.name}</strong>{theme===t.id&&<small>Active</small>}</div><p>{t.description}</p><span className="theme-swatches"><i/><i/><i/></span></div>
  </label>)}</div>}
  <div className="theme-settings-note"><Icon name="help"/><p>Seasonal decorations are static and kept away from exam content. All learners receive the selected theme automatically; answers and scores are unaffected.</p></div>
 </section>
  <div className="card theme-live-preview" data-preview-theme={choice} data-preview-layout={preview.layout} style={previewStyle(choice)}><div><h3>Live preview</h3><p>Preview the selected theme before applying it to everyone.</p></div><div className="theme-demo"><div className="theme-demo-header">IELTS Practice <span>Teacher workspace</span></div><div className="theme-demo-body"><div className="theme-demo-sidebar"><span>Overview</span><strong>Practice exams</strong><span>Learner sessions</span></div><div className="theme-demo-content"><span>YOUR PRACTICE</span><strong>Ready to practise?</strong>{preview.assets.hero&&<img className="theme-demo-art" src={preview.assets.hero} alt=""/>}<p>Reading · 40 questions</p><span className="theme-demo-action">Start practice</span></div></div></div></div>
 </div></>;
}
