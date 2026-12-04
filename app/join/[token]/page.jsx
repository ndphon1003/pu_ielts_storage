import JoinForm from './join-form';
import AuthLayout from '../../../components/auth-layout';
export const metadata = { title: 'Start your exam | PU IELTS Storage', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default async function JoinPage({ params }) { const {token}=await params; return <AuthLayout><div className="login-card guest-entry"><JoinForm token={token}/></div></AuthLayout>; }
