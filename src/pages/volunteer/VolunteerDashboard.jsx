import { useAuth } from '../../contexts/AuthContext';
import { useCollection } from '../../hooks/useFirestore';
import { Link } from 'react-router-dom';
import { Clock, CheckCircle2, ListTodo, ArrowRight, Calendar, User } from 'lucide-react';

export default function VolunteerDashboard() {
  const { user, userData } = useAuth();
  const { data: tasks } = useCollection('tasks', []);

  const myOngoing = tasks.filter(t => t.assignedTo === user?.uid && ['assigned', 'in_progress'].includes(t.status));
  const myCompleted = tasks.filter(t => t.assignedTo === user?.uid && t.status === 'completed');
  const upcoming = tasks.filter(t => t.status === 'open').sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0));

  const metrics = [
    { icon: Clock, value: myOngoing.length, label: 'Ongoing Tasks', color: 'warning' },
    { icon: CheckCircle2, value: myCompleted.length, label: 'Completed Tasks', color: 'success' },
    { icon: ListTodo, value: upcoming.length, label: 'Pending Tasks', color: 'primary' },
  ];

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, <span className="text-gradient">{userData?.name || 'Volunteer'}</span></h1>
          <p className="page-subtitle">Your volunteer dashboard</p>
        </div>
        <Link to="/volunteer/work" className="btn btn-primary">Browse Tasks <ArrowRight size={16} /></Link>
      </div>

      <div className="grid grid-3 gap-lg stagger-children" style={{ marginBottom: 32 }}>
        {metrics.map(({ icon: Icon, value, label, color }) => (
          <div key={label} className="metric-card">
            <div className={`metric-icon ${color}`}><Icon size={24} /></div>
            <div className="metric-info"><div className="metric-value">{value}</div><div className="metric-label">{label}</div></div>
          </div>
        ))}
      </div>

      <div className="grid grid-3 gap-lg">
        {/* Ongoing */}
        <div className="card">
          <h3 className="heading-4" style={{ marginBottom: 16 }}>Ongoing Tasks</h3>
          <div className="scroll-column flex flex-col gap-sm">
            {myOngoing.length === 0 ? <div className="empty-state">No ongoing tasks</div> : myOngoing.map(task => (
              <div key={task.id} className="task-card">
                <span style={{ fontSize: 13, fontWeight: 500 }}>{task.title}</span>
                <div className="flex items-center justify-between" style={{ marginTop: 8 }}>
                  <span className="badge badge-warning" style={{ fontSize: 10 }}>{task.status === 'in_progress' ? 'In Progress' : 'Assigned'}</span>
                  <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{task.progress || 0}%</span>
                </div>
                <div className="progress-bar" style={{ marginTop: 6 }}><div className="progress-fill" style={{ width: `${task.progress || 0}%` }} /></div>
              </div>
            ))}
          </div>
        </div>

        {/* Completed */}
        <div className="card">
          <h3 className="heading-4" style={{ marginBottom: 16 }}>Completed</h3>
          <div className="scroll-column flex flex-col gap-sm">
            {myCompleted.length === 0 ? <div className="empty-state">No completed tasks</div> : myCompleted.map(task => (
              <div key={task.id} className="task-card" style={{ cursor: 'default' }}>
                <span style={{ fontSize: 13, fontWeight: 500 }}>{task.title}</span>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 6 }}>
                  <Calendar size={12} style={{ display: 'inline', marginRight: 4 }} />
                  {task.completedAt?.toDate ? task.completedAt.toDate().toLocaleDateString() : 'N/A'}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming */}
        <div className="card">
          <h3 className="heading-4" style={{ marginBottom: 16 }}>Upcoming Tasks</h3>
          <div className="scroll-column flex flex-col gap-sm">
            {upcoming.length === 0 ? <div className="empty-state">No pending tasks</div> : upcoming.slice(0, 10).map((task, i) => (
              <div key={task.id} className="flex items-center gap-sm" style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                <span style={{ width: 24, height: 24, borderRadius: '50%', fontSize: 11, fontWeight: 700, background: 'var(--gradient-primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
                <div style={{ flex: 1 }}>
                  <span style={{ fontSize: 13 }}>{task.title}</span>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{task.taskType}</div>
                </div>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary-400)' }}>{task.priorityScore || 0}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
