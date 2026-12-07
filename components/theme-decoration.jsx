'use client';
import {useSiteTheme} from './site-theme-provider';
import {resolveTheme} from '../lib/site-themes.mjs';
import ThemeParticles from './theme-particles';

// Shared slots. Decorative artwork is controlled by the active theme's tokens.
export function ThemeIllustration({placement='auth'}){
 return <><img className="default-study-art" src="/images/study-illustration.svg" alt="An inviting study desk with books and a laptop"/><div className={'theme-study-art theme-'+placement+'-art'} aria-hidden="true">{placement==='home'&&<ThemeParticles/>}</div></>;
}
export function ThemeSidebarArt({motion=true}={}){return <div className="theme-sidebar-art" aria-hidden="true">{motion&&<ThemeParticles/>}</div>;}
// Result chrome is a shared slot; the ordinary layout has no decorative wrapper.
export function ThemeResultHeader({children,decorated=true}){
 return <header className={'theme-result-header'+(decorated?' theme-result-header-decorated':'')}>
  {decorated&&<><div className="theme-result-art" aria-hidden="true"/><ThemeParticles/></>}
  <div className="theme-result-copy">{children}</div>
 </header>;
}
export function ThemeBanner(){
 const {theme}=useSiteTheme(),t=resolveTheme(theme);
 if(!t.banner)return null;
 return <section className={'theme-banner'+(t.assets.hero?' has-art':'')} aria-label="Seasonal greeting">
  {t.assets.hero&&<img className="theme-banner-art" src={t.assets.hero} alt="" aria-hidden="true"/>}
  <ThemeParticles/>
  <div className="theme-banner-copy"><span className="theme-banner-kicker">{t.banner.kicker}</span><h2>{t.banner.title}</h2><p>{t.banner.description}</p></div>
 </section>;
}
export function ThemeResultGreeting(){
 const {theme}=useSiteTheme(),t=resolveTheme(theme);
 return t.greeting?<div className="theme-result-greeting">{t.greeting}</div>:null;
}
