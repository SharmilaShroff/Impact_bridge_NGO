import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCollection } from '../../hooks/useFirestore';
import { Link } from 'react-router-dom';
import { ListTodo, CheckCircle2, Clock, ArrowRight, Shield, User, Calendar } from 'lucide-react';

export default function NGODashboard() {
  const { user, userData } = useAuth();
  const { data: tasks } = useCollection('tasks', [{ type: 'where', field: 'ngoId', op: '==', value: user?.uid || '' }]);
  const [selectedTask, setSelectedTask] = useState(null);

  const activeTasks = tasks.filter(t => ['assigned', 'in_progress'].includes(t.status));
  const availableTasks = tasks.filter(t => t.status === 'open');
  const completedTasks = tasks.filter(t => t.status === 'completed');

  const metrics = [
    { icon: Clock, value: activeTasks.length, label: 'Active Tasks', color: 'warning' },
    { icon: ListTodo, value: availableTasks.length, label: 'Available Tasks', color: 'primary' },
    { icon: CheckCircle2, value: completedTasks.length, label: 'Completed Tasks', color: 'success' },
  ];

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, <span className="text-gradient">{userData?.name || 'Organization'}</span></h1>
          <p className="page-subtitle">Manage your organization's operations and resources</p>
        </div>
        <Link to="/ngo/tasks" className="btn btn-primary">+ Create Task</Link>
      </div>

      <div className="grid grid-3 gap-lg stagger-children" style={{ marginBottom: 32 }}>
        {metrics.map(({ icon: Icon, value, label, color }) => (
          <div key={label} className="metric-card">
            <div className={`metric-icon ${color}`}><Icon size={24} /></div>
            <div className="metric-info">
              <div className="metric-value">{value}</div>
              <div className="metric-label">{label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-3 gap-lg">
        {/* Active Tasks */}
        <div className="card">
          <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
            <h3 className="heading-4">Active Tasks</h3>
            <Link to="/ngo/tasks" className="btn btn-ghost btn-sm">View All <ArrowRight size={14} /></Link>
          </div>
          <div className="scroll-column flex flex-col gap-sm">
            {activeTasks.length === 0 ? <div className="empty-state">No active tasks</div> : activeTasks.map(task => (
              <div key={task.id} className="task-card" onClick={() => setSelectedTask(selectedTask?.id === task.id ? null : task)}>
                <div className="flex items-center justify-between">
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{task.title}</span>
                  <span className="badge badge-warning" style={{ fontSize: 10 }}>{task.status === 'in_progress' ? 'In Progress' : 'Assigned'}</span>
                </div>
                {selectedTask?.id === task.id && (
                  <div style={{ marginTop: 12, padding: 12, background: 'var(--bg-primary)', borderRadius: 8, fontSize: 13 }} className="animate-fade-in">
                    <div className="flex items-center gap-sm" style={{ marginBottom: 8 }}><User size={14} /> <strong>Volunteer:</strong> {task.assignedVolunteerName || 'Unassigned'}</div>
                    <div className="flex items-center gap-sm" style={{ marginBottom: 8 }}><Clock size={14} /> <strong>Progress:</strong> {task.progress || 0}%</div>
                    <div className="progress-bar"><div className="progress-fill" style={{ width: `${task.progress || 0}%` }} /></div>
                    <p style={{ marginTop: 8, color: 'var(--text-secondary)' }}>{task.description || 'No details'}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Priority Column */}
        <div className="card">
          <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
            <h3 className="heading-4"><Shield size={16} style={{ display: 'inline', marginRight: 6 }} />Priority Queue</h3>
            <Link to="/ngo/priority" className="btn btn-ghost btn-sm">View <ArrowRight size={14} /></Link>
          </div>
          <div className="scroll-column flex flex-col gap-sm">
            {availableTasks.length === 0 ? <div className="empty-state">No prioritized tasks</div> :
              [...availableTasks].sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0)).map((task, i) => (
                <div key={task.id} className="flex items-center gap-sm" style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                  <span style={{ width: 24, height: 24, borderRadius: '50%', fontSize: 11, fontWeight: 700, background: 'var(--gradient-primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
                  <span style={{ flex: 1, fontSize: 13 }}>{task.title}</span>
                  <span className="badge badge-accent" style={{ fontSize: 10 }}>{task.taskType || 'General'}</span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary-400)' }}>{task.priorityScore || 0}</span>
                </div>
              ))}
          </div>
        </div>

        {/* Completed Tasks */}
        <div className="card">
          <h3 className="heading-4" style={{ marginBottom: 16 }}>Completed Tasks</h3>
          <div className="scroll-column flex flex-col gap-sm">
            {completedTasks.length === 0 ? <div className="empty-state">No completed tasks yet</div> : completedTasks.map(task => (
              <div key={task.id} className="task-card" style={{ cursor: 'default' }}>
                <span style={{ fontSize: 13, fontWeight: 500 }}>{task.title}</span>
                <div className="flex items-center justify-between" style={{ marginTop: 6 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}><Calendar size={12} style={{ display: 'inline', marginRight: 4 }} />{task.completedAt?.toDate ? task.completedAt.toDate().toLocaleDateString() : 'N/A'}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}><User size={12} style={{ display: 'inline', marginRight: 4 }} />{task.assignedVolunteerName || 'N/A'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Task Detail Modal */}
    </div>
  );
}
