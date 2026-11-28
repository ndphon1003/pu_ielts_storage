export default function Home() {
  return (
    <main id="main-content" className="public-home">
      <section className="card public-intro">
        <img src="/images/study-illustration.svg" alt="A welcoming study desk" />
        <span className="eyebrow">PERSONAL IELTS PRACTICE</span>
        <h1>Practice IELTS.<br />Grow with your teacher.</h1>
        <p>Students: open the exam link sent by your teacher and enter your details to start. No account is needed.</p>
        <a className="btn" href="/login">Teacher login</a>
      </section>
    </main>
  );
}
