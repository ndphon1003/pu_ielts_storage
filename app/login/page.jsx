import LoginForm from './login-form';
import AuthLayout from '../../components/auth-layout';
import Icon from '../../components/ui-icon';
export const metadata = { title: 'Teacher login | PU IELTS Storage' };
export default function LoginPage() {
  return <AuthLayout><div className="login-card"><span className="login-emblem"><Icon name="cap"/></span><span className="eyebrow">LET'S KEEP GROWING</span><h1>Teacher login.</h1><p className="login-intro">Manage your exams and learner sessions. Students enter through their exam link.</p><LoginForm/><p className="login-footnote"><Icon name="lock"/>Your own space to learn and improve.</p></div></AuthLayout>;
}
