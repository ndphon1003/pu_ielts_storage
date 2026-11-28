import LoginForm from './login-form';

export const metadata = { title: 'Teacher login | PU IELTS Storage' };

export default function LoginPage() {
  return (
    <main id="main-content" className="auth-layout">
      <aside className="auth-story">
        <a className="brand" href="/">IELTS <b>Practice</b></a>
        <span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span>
        <h2>Small steps.<br />Real progress.<br />Brighter futures.</h2>
        <p>A space to practise, get thoughtful feedback, and grow with your teacher.</p>
        <img src="/images/study-illustration.svg" alt="An inviting study desk" />
      </aside>
      <section className="auth-form-side">
        <a className="back-link" href="/">← Back to home</a>
        <div className="card login-card">
          <span className="eyebrow">LET'S KEEP GROWING</span>
          <h1>Teacher login.</h1>
          <p>Manage your exams and learner sessions. Students enter through their exam link.</p>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
