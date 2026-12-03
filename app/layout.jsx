import './globals.css';
import './ui-polish.css';

export const metadata = {
  title: 'PU IELTS Storage',
  description: 'Personal IELTS practice with your teacher.',
};

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
