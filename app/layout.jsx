import './globals.css';
import './ui-polish.css';
import './site-themes.css';
import SiteThemeProvider from '../components/site-theme-provider';
import ThemedLoading from '../components/themed-loading';
import ThemeParticles from '../components/theme-particles';
import {DEFAULT_THEME,resolveTheme,themeStyles,themeBootstrapScript} from '../lib/site-themes.mjs';

export const metadata = {
  title: 'PU IELTS Storage',
  description: 'Personal IELTS practice with your teacher.',
};

export default function RootLayout({ children }) {
  // Only an allowlisted visual preference is cached. The API remains authoritative.
  const themeBootstrap = themeBootstrapScript();
  return <html lang="en" data-site-theme={DEFAULT_THEME} data-theme-layout={resolveTheme(DEFAULT_THEME).layout} suppressHydrationWarning><head><style id="site-theme-tokens">{themeStyles()}</style><script dangerouslySetInnerHTML={{__html:themeBootstrap}}/></head><body><SiteThemeProvider><div className="theme-bootstrap-loader"><ThemedLoading message="Opening IELTS Practice…"/></div><div className="theme-page-content">{children}</div><ThemeParticles/></SiteThemeProvider></body></html>;
}
