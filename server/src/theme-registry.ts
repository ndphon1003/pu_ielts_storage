// Shared, public design configuration. No credentials or server dependencies.
// Theme overrides inherit BASE_TOKENS; optional decoration slots fall back safely.
export type ThemeLayout = 'plain' | 'illustrated';
export type ThemeDefinition = {
 id: string; name: string; description: string; layout: ThemeLayout;
 tokens: Record<string,string>;
 assets: { hero?:string; sidebar?:string; header?:string; trim?:string; loading?:string; preview?:string };
 banner?: {kicker:string;title:string;description:string}; greeting?:string;
 particles?: {asset:string;tileWidth:number;tileHeight:number;durationSeconds:number;opacity:number};
};
export const BASE_TOKENS: Record<string,string> = {
  "primary": "#2563eb",
  "primary-hover": "#1d4ed8",
  "ink": "#1c3152",
  "muted": "#536783",
  "line": "#e0e7f1",
  "background": "#f6f8fc",
  "surface-soft": "#f2f6fc",
  "sky": "#eff6ff",
  "focus": "#93b9ff",
  "theme-accent": "#64748b",
  "theme-tint": "#edf4ff",
  "theme-pattern": "#2563eb12",
  "theme-link": "#285fb8",
  "theme-sidebar-background": "linear-gradient(165deg,var(--primary),var(--primary-hover))",
  "theme-sidebar-text": "#fff",
  "theme-sidebar-heading": "#f4e6cc",
  "theme-sidebar-active-bg": "var(--surface-soft)",
  "theme-sidebar-active-ink": "var(--primary-hover)",
  "theme-sidebar-rule": "var(--theme-accent)",
  "theme-header-background": "var(--primary-hover)",
  "theme-header-text": "#fff",
  "theme-header-overlay": "linear-gradient(90deg,var(--theme-header-background) 0%,var(--theme-header-background) 24%,transparent 80%)",
  "theme-profile-bg": "var(--theme-header-background)",
  "theme-profile-rule": "var(--theme-accent)",
  "theme-profile-avatar": "var(--surface-soft)",
  "theme-profile-avatar-ink": "var(--theme-sidebar-active-ink)",
  "theme-banner-background": "linear-gradient(100deg,var(--theme-header-background),var(--primary-hover))",
  "theme-banner-text": "var(--theme-header-text)",
  "theme-banner-accent": "var(--theme-sidebar-heading)",
  "theme-banner-muted": "var(--theme-header-text)",
  "theme-story-background": "var(--theme-banner-background)",
  "theme-story-text": "var(--theme-header-text)",
  "theme-story-accent": "var(--theme-sidebar-heading)",
  "theme-story-muted": "var(--theme-header-text)",
  "theme-heading-font": "inherit",
  "theme-kicker": "var(--theme-link)",
  "theme-surface-raised": "#fff",
  "theme-table-bg": "var(--surface-soft)",
  "theme-table-ink": "var(--muted)",
  "theme-control-border": "var(--line)",
  "theme-timer-ink": "var(--ink)",
  "theme-body-copy": "var(--muted)",
  "theme-public-glow": "var(--surface-soft)",
  "theme-loading-background": "var(--background)",
  "theme-loading-panel": "#fff",
  "theme-loading-border": "var(--line)",
  "theme-loading-track": "var(--line)",
  "theme-brand-background": "var(--primary)",
  "theme-art-shadow": "#17203320",
  "theme-sidebar-active-shadow": "#17203320",
  "theme-preview-nav-text": "#fff",
  "theme-preview-marker": "var(--theme-accent)"
};
export const THEME_DEFINITIONS: ThemeDefinition[] = [
  {
    "id": "basic",
    "name": "Basic",
    "description": "Clean blue and white for everyday practice.",
    "layout": "plain",
    "tokens": {},
    "assets": {
      "preview": "/themes/basic/book.svg"
    }
  },
  {
    "id": "christmas",
    "name": "Christmas",
    "description": "A storybook winter night with festive burgundy, evergreen and gold.",
    "layout": "illustrated",
    "tokens": {
      "primary": "#8f2439",
      "primary-hover": "#711b2c",
      "ink": "#173b35",
      "muted": "#665e53",
      "line": "#e6d7c2",
      "background": "#f8f1e6",
      "surface-soft": "#f1e6d3",
      "sky": "#eaf1e8",
      "focus": "#c89b55",
      "theme-accent": "#cda55b",
      "theme-tint": "#f4ead9",
      "theme-pattern": "#8f24390d",
      "theme-link": "#205c4c",
      "theme-sidebar-background": "radial-gradient(ellipse at 25% 12%,#932c43 0,transparent 55%),linear-gradient(170deg,#761e34,#501527)",
      "theme-sidebar-text": "#fff1db",
      "theme-sidebar-heading": "#ebca98",
      "theme-sidebar-active-bg": "#fff0d5",
      "theme-sidebar-active-ink": "#741f33",
      "theme-sidebar-rule": "#d3a45c65",
      "theme-header-background": "#103e36",
      "theme-header-text": "#fff4dd",
      "theme-header-overlay": "linear-gradient(90deg,#103e36 0%,#103e36 24%,#103e3670 50%,#103e3600 80%)",
      "theme-profile-bg": "#0a332fd9",
      "theme-profile-rule": "#dfbf7950",
      "theme-profile-avatar": "#f6dfa9",
      "theme-profile-avatar-ink": "#6b2236",
      "theme-banner-background": "linear-gradient(100deg,#0e3347,#123d51)",
      "theme-banner-text": "#fff4d8",
      "theme-banner-accent": "#f3d391",
      "theme-banner-muted": "#f1e5d3",
      "theme-story-background": "linear-gradient(170deg,#103e36 0%,#103e40 42%,#102f45 100%)",
      "theme-story-text": "#fff4da",
      "theme-story-accent": "#f1cc82",
      "theme-story-muted": "#f2e6cd",
      "theme-heading-font": "Georgia,'Times New Roman',serif",
      "theme-kicker": "#8f5730",
      "theme-surface-raised": "#fffaf1",
      "theme-table-bg": "#fbf5ea",
      "theme-table-ink": "#685b46",
      "theme-control-border": "#d9c9b2",
      "theme-timer-ink": "#58462e",
      "theme-body-copy": "#5c5144",
      "theme-public-glow": "#eadac2",
      "theme-loading-background": "linear-gradient(160deg,#103e36,#102f45)",
      "theme-loading-panel": "#fffaf0",
      "theme-loading-border": "#d8b26b",
      "theme-loading-track": "#e8d6ad",
      "theme-brand-background": "#174a3f",
      "theme-art-shadow": "#071f2a50",
      "theme-sidebar-active-shadow": "#37101d40",
      "theme-preview-marker": "#b77173"
    },
    "assets": {
      "hero": "/themes/christmas/winter-night.svg",
      "sidebar": "/themes/christmas/sidebar.svg",
      "header": "/themes/christmas/header.svg",
      "trim": "/themes/christmas/awning.svg",
      "loading": "/themes/christmas/loading.svg",
      "preview": "/themes/christmas/winter-night.svg"
    },
    "banner": {
      "kicker": "✦ SEASON OF LEARNING ✦",
      "title": "Make this season shine.",
      "description": "Warm wishes and bright new beginnings."
    },
    "greeting": "✦ Season’s greetings · Keep shining ✦",
    "particles": {
      "asset": "/themes/christmas/snow-particles.svg",
      "tileWidth": 240,
      "tileHeight": 180,
      "durationSeconds": 30,
      "opacity": 0.32
    }
  },
  {
    "id": "halloween",
    "name": "Halloween",
    "description": "Pumpkin orange, plum and a soft autumn background.",
    "layout": "plain",
    "tokens": {
      "primary": "#a64a13",
      "primary-hover": "#83370f",
      "ink": "#3c2a36",
      "muted": "#72594d",
      "line": "#eadccf",
      "background": "#faf5ed",
      "surface-soft": "#fcebd9",
      "sky": "#fcebd9",
      "focus": "#e4a16f",
      "theme-accent": "#704193",
      "theme-tint": "#fcebd9",
      "theme-pattern": "#70419312",
      "theme-link": "#8b3e13",
      "theme-loading-panel": "#fffaf5",
      "theme-loading-border": "#e6c7a8"
    },
    "assets": {
      "loading": "/themes/halloween/loading.svg",
      "preview": "/themes/halloween/loading.svg"
    }
  }
];
export const DEFAULT_THEME = 'basic';
export const THEME_IDS = THEME_DEFINITIONS.map(t=>t.id);
export function validTheme(id:unknown): id is string {return typeof id==='string'&&THEME_IDS.includes(id);}
export function resolveTheme(id:unknown, definitions:ThemeDefinition[]=THEME_DEFINITIONS){
 const definition=definitions.find(t=>t.id===id)??definitions.find(t=>t.id===DEFAULT_THEME);
 if(!definition)throw new Error('Missing default theme');
 const tokens={...BASE_TOKENS,...definition.tokens};
 return {...definition,tokens,primary:tokens.primary,accent:tokens['theme-accent'],background:tokens.background,soft:tokens['theme-tint'],ink:tokens.ink};
}
const assetUrl=(path?:string)=>path?'url('+JSON.stringify(path)+')':'none';
// All visual slots are inherited CSS custom properties; no page needs theme IDs.
export function themeVariables(id:unknown, definitions:ThemeDefinition[]=THEME_DEFINITIONS){
 const t=resolveTheme(id,definitions);
 // Basic retains the existing base stylesheet; only slot defaults are needed.
 const tokens=t.id===DEFAULT_THEME?{}:Object.fromEntries(Object.entries(t.tokens).map(([key,value])=>['--'+key,value]));
 const particles=t.particles;
 return {...tokens,'--theme-hero-art':assetUrl(t.assets.hero),'--theme-sidebar-art':assetUrl(t.assets.sidebar),'--theme-header-art':assetUrl(t.assets.header),'--theme-trim-art':assetUrl(t.assets.trim),'--theme-loading-art':assetUrl(t.assets.loading),
  '--theme-loading-display':t.assets.loading?'block':'none','--theme-loading-default-display':t.assets.loading?'none':'block','--theme-sidebar-display':t.assets.sidebar?'block':'none','--theme-sidebar-space':t.assets.sidebar?'clamp(120px,30vh,270px)':'0px','--theme-sidebar-space-small':t.assets.sidebar?'clamp(78px,19vh,125px)':'0px','--theme-sidebar-note-display':t.assets.sidebar?'none':'block',
  '--theme-study-display':t.assets.hero?'block':'none','--theme-study-default-display':t.assets.hero?'none':'block',
  '--theme-particle-display':particles?'block':'none','--theme-particle-art':assetUrl(particles?.asset),
  '--theme-particle-width':(particles?.tileWidth??240)+'px','--theme-particle-height':(particles?.tileHeight??180)+'px',
  '--theme-particle-duration':(particles?.durationSeconds??24)+'s','--theme-particle-opacity':String(particles?.opacity??0)};
}
export function themeStyles(definitions:ThemeDefinition[]=THEME_DEFINITIONS){return definitions.map(t=>'html[data-site-theme="'+t.id+'"]{'+Object.entries(themeVariables(t.id,definitions)).map(([k,v])=>k+':'+v+';').join('')+'}').join('\n');}
export function themeBootstrapScript(definitions:ThemeDefinition[]=THEME_DEFINITIONS){
 const layouts=Object.fromEntries(definitions.map(t=>[t.id,t.layout]));
 return '(function(){var r=document.documentElement,m='+JSON.stringify(layouts)+';try{var t=localStorage.getItem("ielts-site-theme");if(Object.prototype.hasOwnProperty.call(m,t)){r.dataset.siteTheme=t;r.dataset.themeLayout=m[t];return;}}catch(e){}r.dataset.themePending="true";})();';
}
// Resolve token references against the preview selection, never the active DOM root.
function previewToken(tokens:Record<string,string>,key:string,seen=new Set<string>()):string {
 if(seen.has(key))throw new Error('Circular design token: '+key);
 const next=new Set(seen);next.add(key);
 return (tokens[key]??'transparent').replace(/var\(--([\w-]+)\)/g,(_match,name:string)=>previewToken(tokens,name,next));
}
export function previewStyle(id:unknown,definitions:ThemeDefinition[]=THEME_DEFINITIONS){
 const t=resolveTheme(id,definitions),p=(key:string)=>previewToken(t.tokens,key);
 return {'--sample-primary':p('primary'),'--sample-accent':p('theme-accent'),'--sample-bg':p('background'),'--sample-soft':p('theme-tint'),'--sample-ink':p('ink'),'--sample-header-bg':p('theme-header-background'),'--sample-header-art':assetUrl(t.assets.header),'--sample-sidebar-bg':t.layout==='illustrated'?p('theme-sidebar-background'):'#fff','--sample-sidebar-text':t.layout==='illustrated'?p('theme-sidebar-text'):p('ink'),'--sample-sidebar-active':t.layout==='illustrated'?p('theme-sidebar-heading'):p('primary'),'--sample-sidebar-marker':t.layout==='illustrated'?p('theme-preview-marker'):p('theme-tint')};
}
