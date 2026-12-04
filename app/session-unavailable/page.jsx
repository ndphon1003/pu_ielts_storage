import AuthLayout from '../../components/auth-layout';
export const metadata = { title: 'Session unavailable | PU IELTS Storage' };
export default function SessionUnavailable() {return <AuthLayout><div className="login-card"><h1>Session unavailable.</h1><p>Open the original exam link in the browser where you started. If browser storage was cleared or access was revoked, ask your teacher for a new link.</p><a className="btn btn-secondary" href="/">Back to home</a></div></AuthLayout>;}
