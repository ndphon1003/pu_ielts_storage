import JoinForm from './join-form';
export const metadata = { title: 'Start your exam | PU IELTS Storage', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default async function JoinPage({ params }) {
  const {token}=await params;
  return <main className="public-home" id="main-content"><section className="card login-card"><JoinForm token={token}/></section></main>;
}
