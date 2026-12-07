import Icon from './ui-icon';

// CSS reads the global theme from the document; no separate theme request or timer.
export function LoadingSpinner(){return <span className="themed-spinner" aria-hidden="true"/>;}
export default function ThemedLoading({message='Loading your workspace…',inline=false}){
 const content=<div className={'themed-loading-panel'+(inline?' themed-loading-inline':'')} role="status" aria-live="polite">
   <div className="themed-loading-emblem" aria-hidden="true"><Icon name="cap"/><span className="themed-loading-tree"><svg viewBox="0 0 56 56" width="56" height="56"><path d="m28 6 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="#d9ad60"/><path d="m28 18-13 17h7L9 47h38L34 35h7Z" fill="#28604b"/><path d="M25 47h6v5h-6z" fill="#9d6843"/><circle cx="22" cy="33" r="2.5" fill="#b73b4c"/><circle cx="34" cy="42" r="2.5" fill="#d9ad60"/></svg></span><span className="themed-loading-pumpkin"><svg viewBox="0 0 56 56" width="56" height="56"><path d="M29 19q-5-9 4-13" stroke="#61733e" strokeWidth="4" strokeLinecap="round" fill="none"/><ellipse cx="28" cy="34" rx="23" ry="16" fill="#d77928"/><ellipse cx="28" cy="34" rx="13" ry="16" fill="#f3a347"/><path d="m14 31 6-7 5 7zm17 0 5-7 6 7zm-13 7q10 10 20 0" fill="#57303b"/></svg></span></div>
   <div className="themed-loading-text"><strong>{message}</strong><span className="themed-loading-subtitle">Getting things ready for you.</span></div>
   <LoadingSpinner/>
 </div>;
 return inline?content:<main className="themed-loading-screen">{content}</main>;
}
