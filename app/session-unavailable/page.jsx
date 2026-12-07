import AuthLayout from '../../components/auth-layout';
export const metadata = { title: 'Session unavailable | PU IELTS Storage' };
export default function SessionUnavailable() {return <AuthLayout><div className="login-card"><h1>Session unavailable.</h1><p>Open the exam or session link in the browser where you originally started. If browser storage was cleared or access was revoked, contact your teacher. A new invitation creates a separate session and does not restore your previous answers.</p><a className="btn btn-secondary" href="/">Back to home</a></div></AuthLayout>;}
