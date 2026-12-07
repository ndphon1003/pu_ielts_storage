import Icon from './ui-icon';
import {ThemeIllustration} from './theme-decoration';
import ThemeParticles from './theme-particles';
export default function AuthLayout({ children }) {
  return <div className="auth-layout">
    <aside className="auth-story"><ThemeParticles/>
      <a className="brand" href="/"><span className="brand-mark"><Icon name="cap"/></span><span>IELTS <b>Practice</b></span></a>
      <div className="auth-story-content"><span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span><h1>Small steps.<br/>Real progress.<br/><span>Brighter futures.</span></h1><p>A space to practise, get thoughtful feedback,<br/>and grow with your teacher.</p><ThemeIllustration placement="auth"/></div>
      <span className="auth-footer">Better practice. Higher possibilities.</span>
    </aside>
    <main id="main-content" className="auth-form-side"><a className="back-link" href="/"><Icon name="back"/>Back to home</a>{children}</main>
  </div>;
}
