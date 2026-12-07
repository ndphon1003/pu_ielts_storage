import './globals.css';
import './ui-polish.css';
import './site-themes.css';
import SiteThemeProvider from '../components/site-theme-provider';

export const metadata = {
  title: 'PU IELTS Storage',
  description: 'Personal IELTS practice with your teacher.',
};

export default function RootLayout({ children }) {
  return <html lang="en" data-site-theme="basic" suppressHydrationWarning><body><SiteThemeProvider>{children}</SiteThemeProvider></body></html>;
}
