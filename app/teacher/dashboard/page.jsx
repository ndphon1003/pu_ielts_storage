'use client';
import { useTeacher, examTitle, Status, statusOf, dateLabel } from '../teacher-provider';
export default function Dashboard() {
  const { user, exams, attempts } = useTeacher();
  const pending = attempts.filter(a => a.status === 'SUBMITTED').length;
  const recent = [...attempts].sort((a,b) => b.invitedAt.localeCompare(a.invitedAt)).slice(0,8);
  return <>
    <div className="page-heading"><div><span className="eyebrow">YOUR TEACHING WORKSPACE</span><h1>Hello, {user.fullName}.</h1><p>Upload exams, export a link for each learner, and review their sessions.</p></div><a className="btn" href="/teacher/exams/new">Create exam</a></div>
    <div className="session-stats">{[[exams.length,'practice exams','/teacher/exams'],[attempts.length,'learner sessions','/teacher/attempts'],[pending,'awaiting review','/teacher/attempts?status=SUBMITTED']].map(([count,label,href]) => <a className="card" href={href} key={href}><strong>{count}</strong><span>{label}</span></a>)}</div>
    <section className="card table-wrap"><div className="section-heading"><h2>Recent sessions</h2><a href="/teacher/attempts">View all</a></div><table><thead><tr><th>Learner</th><th>Exam</th><th>Status</th><th>Created</th></tr></thead><tbody>{recent.map(a => <tr key={a._id}><td><a href={'/teacher/attempts/'+a._id}>{a.learner?.fullName || 'Invitation not started'}</a></td><td>{examTitle(exams,a.examId)}</td><td><Status value={statusOf(a)}/></td><td>{dateLabel(a.invitedAt)}</td></tr>)}{!recent.length && <tr><td colSpan={4}>Export a link from a published exam to create the first session.</td></tr>}</tbody></table></section>
  </>;
}
