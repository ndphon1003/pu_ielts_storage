'use client';
import {useSiteTheme} from './site-theme-provider';
import {resolveTheme} from '../lib/site-themes.mjs';

// Shared slots. Decorative artwork is controlled by the active theme's tokens.
export function ThemeIllustration({placement='auth'}){
 return <><img className="default-study-art" src="/images/study-illustration.svg" alt="An inviting study desk with books and a laptop"/><div className={'theme-study-art theme-'+placement+'-art'} aria-hidden="true"/></>;
}
export function ThemeSidebarArt(){return <div className="theme-sidebar-art" aria-hidden="true"/>;}
// Result chrome is a shared slot; the ordinary layout has no decorative wrapper.
export function ThemeResultHeader({children,navigation,decorated=true}){
 const {theme}=useSiteTheme(),t=resolveTheme(theme);
 const art=decorated&&t.layout==='illustrated'&&t.assets.hero;
 return <header className={'theme-result-header'+(decorated?' theme-result-header-decorated':'')+(art?' has-art':'')}>
  <div className="theme-result-copy">{navigation}{children}</div>
  {art&&<img className="theme-result-art" src={art} alt="" aria-hidden="true"/>}
 </header>;
}
export function ThemeBanner(){
 const {theme}=useSiteTheme(),t=resolveTheme(theme);
 if(!t.banner)return null;
 return <section className={'theme-banner'+(t.assets.hero?' has-art':'')} aria-label="Seasonal greeting">
  {t.assets.hero&&<img className="theme-banner-art" src={t.assets.hero} alt="" aria-hidden="true"/>}
  <div className="theme-banner-copy"><span className="theme-banner-kicker">{t.banner.kicker}</span><h2>{t.banner.title}</h2><p>{t.banner.description}</p></div>
 </section>;
}
export function ThemeResultGreeting(){
 const {theme}=useSiteTheme(),t=resolveTheme(theme);
 return t.greeting?<div className="theme-result-greeting">{t.greeting}</div>:null;
}
