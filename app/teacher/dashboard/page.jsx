'use client';
import ChristmasBanner from '../../../components/christmas-banner';
import Icon from '../../../components/ui-icon';
import { useTeacher, examTitle, Status, statusOf, dateLabel } from '../teacher-provider';
export default function Dashboard() {
  const { user, exams, attempts } = useTeacher();
  const pending = attempts.filter(a => a.status === 'SUBMITTED').length;
  const recent = [...attempts].sort((a,b) => b.invitedAt.localeCompare(a.invitedAt)).slice(0,8);
  return <>
    <div className="page-heading"><div><span className="eyebrow">YOUR TEACHING WORKSPACE</span><h1>Hello, {user.fullName}.</h1><p>Upload exams, export a link for each learner, and review their sessions.</p></div><a className="btn" href="/teacher/exams/new"><Icon name="plus"/>Create exam</a></div>
    <ChristmasBanner/>
    <div className="session-stats">{[[exams.length,'Practice exams','/teacher/exams','exams','blue'],[attempts.length,'Learner sessions','/teacher/attempts','attempts','green'],[pending,'Awaiting review','/teacher/attempts?status=SUBMITTED','clock','amber']].map(([count,label,href,icon,tone]) => <a className="card metric-card" href={href} key={href}><div className="metric-top"><span className={'stat-icon '+tone}><Icon name={icon}/></span><Icon name="arrow"/></div><strong>{count}</strong><span>{label}</span></a>)}</div>
    <section className="card table-wrap"><div className="section-heading"><h2>Recent sessions</h2><a className="text-link" href="/teacher/attempts">View all <Icon name="arrow"/></a></div><table><thead><tr><th>Learner</th><th>Exam</th><th>Status</th><th>Created</th></tr></thead><tbody>{recent.map(a => <tr key={a._id}><td><a href={'/teacher/attempts/'+a._id}>{a.learner?.fullName || 'Invitation not started'}</a></td><td>{examTitle(exams,a.examId)}</td><td><Status value={statusOf(a)}/></td><td>{dateLabel(a.invitedAt)}</td></tr>)}{!recent.length && <tr><td colSpan={4}><div className="table-empty"><span className="empty-icon"><Icon name="attempts"/></span><h3>No learner sessions yet</h3><p>Export a link from a published exam to create the first session.</p><a className="btn btn-secondary" href="/teacher/exams">Browse practice exams</a></div></td></tr>}</tbody></table></section>
  </>;
}
