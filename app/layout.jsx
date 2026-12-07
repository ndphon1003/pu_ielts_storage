import './globals.css';
import './ui-polish.css';
import './site-themes.css';
import SiteThemeProvider from '../components/site-theme-provider';
import ThemedLoading from '../components/themed-loading';

export const metadata = {
  title: 'PU IELTS Storage',
  description: 'Personal IELTS practice with your teacher.',
};

export default function RootLayout({ children }) {
  // Only an allowlisted visual preference is cached. The API remains authoritative.
  const themeBootstrap = "(function(){var root=document.documentElement;try{var t=localStorage.getItem('ielts-site-theme');if(t==='basic'||t==='christmas'||t==='halloween'){root.dataset.siteTheme=t;return;}}catch(e){}root.dataset.themePending='true';})();";
  return <html lang="en" data-site-theme="basic" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:themeBootstrap}}/></head><body><SiteThemeProvider><div className="theme-bootstrap-loader"><ThemedLoading message="Opening IELTS Practice…"/></div><div className="theme-page-content">{children}</div></SiteThemeProvider></body></html>;
}
