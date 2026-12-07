import Icon from './ui-icon';
export default function AuthLayout({ children }) {
  return <div className="auth-layout">
    <aside className="auth-story">
      <a className="brand" href="/"><span className="brand-mark"><Icon name="cap"/></span><span>IELTS <b>Practice</b></span></a>
      <div className="auth-story-content"><span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span><h1>Small steps.<br/>Real progress.<br/><span>Brighter futures.</span></h1><p>A space to practise, get thoughtful feedback,<br/>and grow with your teacher.</p><img className="default-study-art" src="/images/study-illustration.svg" alt="An inviting study desk with books and a laptop"/><div className="christmas-auth-art" role="img" aria-label="Illustrated Christmas winter village with Santa and reindeer"/></div>
      <span className="auth-footer">Better practice. Higher possibilities.</span>
    </aside>
    <main id="main-content" className="auth-form-side"><a className="back-link" href="/"><Icon name="back"/>Back to home</a>{children}</main>
  </div>;
}
