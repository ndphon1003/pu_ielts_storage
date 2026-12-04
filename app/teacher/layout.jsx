import TeacherProvider from './teacher-provider';
export const metadata = { title: 'Teacher workspace | PU IELTS Storage' };
export default function Layout({ children }) {
  return <TeacherProvider>{children}</TeacherProvider>;
}
