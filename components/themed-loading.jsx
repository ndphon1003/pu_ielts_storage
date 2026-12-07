import Icon from './ui-icon';
import ThemeParticles from './theme-particles';

// CSS reads the global theme from the document; no separate theme request or timer.
export function LoadingSpinner(){return <span className="themed-spinner" aria-hidden="true"/>;}
export default function ThemedLoading({message='Loading your workspace…',inline=false}){
 const content=<div className={'themed-loading-panel'+(inline?' themed-loading-inline':'')} role="status" aria-live="polite">
   <div className="themed-loading-emblem" aria-hidden="true"><Icon name="cap"/><span className="themed-loading-art"/></div>
   <div className="themed-loading-text"><strong>{message}</strong><span className="themed-loading-subtitle">Getting things ready for you.</span></div>
   <LoadingSpinner/>
 </div>;
 return inline?content:<main className="themed-loading-screen"><ThemeParticles/>{content}</main>;
}
