import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCollection, addDocument, updateDocument, deleteDocument } from '../../hooks/useFirestore';
import { useNotification } from '../../contexts/NotificationContext';
import { generateFormSchema } from '../../services/aiService';
import { Plus, X, Trash2, Edit3, Sparkles, Save } from 'lucide-react';

const TASK_TYPES = ['Food', 'Vaccine', 'Education', 'Healthcare', 'Shelter', 'Clothing', 'Other'];

export default function TaskManagement() {
  const { user } = useAuth();
  const notify = useNotification();
  const { data: tasks, loading } = useCollection('tasks', [{ type: 'where', field: 'ngoId', op: '==', value: user?.uid || '' }]);
  const { data: resources } = useCollection('resources', [{ type: 'where', field: 'ngoId', op: '==', value: user?.uid || '' }]);
  const { data: taskUpdates } = useCollection('task_updates', []);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [expandedTask, setExpandedTask] = useState(null);
  const [form, setForm] = useState({ title: '', taskType: 'Food', description: '', priorityWeight: 5, dataFields: '', resourceFields: '' });
  const [dataFormSchema, setDataFormSchema] = useState(null);
  const [resourceFormSchema, setResourceFormSchema] = useState(null);

  const set = (key) => (e) => setForm(p => ({ ...p, [key]: e.target.value }));

  const handleGenerateDataForm = async () => {
    if (!form.dataFields.trim()) { notify.warning('Enter field names first'); return; }
    setAiLoading(true);
    try {
      const schema = await generateFormSchema(form.dataFields, `${form.taskType} data collection`);
      setDataFormSchema(schema);
      notify.success('Data collection form generated!');
    } catch (err) { notify.error('AI form generation failed: ' + err.message); }
    finally { setAiLoading(false); }
  };

  const handleGenerateResourceForm = async () => {
    if (!form.resourceFields.trim()) { notify.warning('Enter resource field names first'); return; }
    setAiLoading(true);
    try {
      const schema = await generateFormSchema(form.resourceFields, `${form.taskType} resource management`);
      setResourceFormSchema(schema);
      notify.success('Resource form generated!');
    } catch (err) { notify.error('AI form generation failed: ' + err.message); }
    finally { setAiLoading(false); }
  };

  const handleCreate = async () => {
    if (!form.title.trim()) { notify.warning('Enter a task title'); return; }
    setSaving(true);
    try {
      await addDocument('tasks', {
        ngoId: user.uid,
        title: form.title,
        taskType: form.taskType,
        description: form.description,
        priorityWeight: Number(form.priorityWeight) || 5,
        priorityScore: Number(form.priorityWeight) * 10,
        status: 'open',
        progress: 0,
        dataCollectionForm: dataFormSchema || null,
        resourceForm: resourceFormSchema || null,
        assignedTo: null,
        assignedVolunteerName: null,
      });
      notify.success('Task created successfully!');
      setShowCreate(false);
      setForm({ title: '', taskType: 'Food', description: '', priorityWeight: 5, dataFields: '', resourceFields: '' });
      setDataFormSchema(null);
      setResourceFormSchema(null);
    } catch (err) { notify.error('Failed to create task: ' + err.message); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this task?')) return;
    try { await deleteDocument('tasks', id); notify.success('Task deleted'); }
    catch (err) { notify.error(err.message); }
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Task Management</h1>
          <p className="page-subtitle">Create and manage tasks for volunteers</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)} id="create-task-btn"><Plus size={16} /> Create New Task</button>
      </div>

      {/* Task List */}
      <div className="flex flex-col gap-md">
        {loading ? <div className="loader"><div className="loader-spinner" /></div> :
         tasks.length === 0 ? <div className="empty-state card">No tasks created yet. Click "Create New Task" to get started.</div> :
         tasks.map(task => {
          const taskRes = resources.filter(r => r.taskId === task.id);
          const updates = taskUpdates.filter(u => u.taskId === task.id).sort((a, b) => {
            const aT = a.createdAt?.toDate?.() || new Date(0);
            const bT = b.createdAt?.toDate?.() || new Date(0);
            return bT - aT;
          });
          const isExp = expandedTask === task.id;
          const progress = task.progress || 0;

          return (
          <div key={task.id} className="card" style={{ padding: '16px 20px' }}>
            <div className="flex items-center justify-between" style={{ cursor: 'pointer' }} onClick={() => setExpandedTask(isExp ? null : task.id)}>
              <div style={{ flex: 1 }}>
                <div className="flex items-center gap-sm" style={{ marginBottom: 4 }}>
                  <span style={{ fontWeight: 600 }}>{task.title}</span>
                  <span className="badge badge-accent" style={{ fontSize: 10 }}>{task.taskType}</span>
                  <span className={`badge ${task.status === 'completed' ? 'badge-success' : task.status === 'open' ? 'badge-primary' : 'badge-warning'}`} style={{ fontSize: 10 }}>{task.status}</span>
                  {task.assignedVolunteerName && <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>👤 {task.assignedVolunteerName}</span>}
                </div>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{task.description || 'No description'}</p>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>Priority: {task.priorityWeight || 'N/A'} • Score: {task.priorityScore || 0} • {taskRes.length} resources • {updates.length} updates</div>
              </div>
              <div className="flex items-center gap-sm">
                <span style={{ fontSize: 13, fontWeight: 700, color: progress >= 100 ? 'var(--success-400)' : 'var(--primary-400)' }}>{progress}%</span>
                <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{isExp ? '▲' : '▼'}</span>
                <button className="btn btn-ghost btn-icon" onClick={(e) => { e.stopPropagation(); handleDelete(task.id); }}><Trash2 size={16} /></button>
              </div>
            </div>

            {/* Progress Bar */}
            {task.status !== 'open' && (
              <div style={{ marginTop: 8 }}>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${progress}%`, background: progress >= 100 ? 'var(--success-400)' : 'var(--gradient-primary)', transition: 'width 0.6s ease' }} />
                </div>
              </div>
            )}

            {/* Expanded Details */}
            {isExp && (
              <div className="animate-fade-in" style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
                {/* Resource Status */}
                {taskRes.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>📦 Resource Status</h4>
                    <div className="grid grid-2 gap-sm">
                      {taskRes.map(r => {
                        const usagePct = r.quantity > 0 ? Math.round(((r.used || 0) / r.quantity) * 100) : 0;
                        return (
                          <div key={r.id} style={{ padding: 10, background: 'var(--bg-primary)', borderRadius: 8, fontSize: 12 }}>
                            <div className="flex justify-between" style={{ marginBottom: 4 }}>
                              <span style={{ fontWeight: 500 }}>{r.name}</span>
                              <span style={{ color: usagePct >= 100 ? 'var(--success-400)' : 'var(--text-tertiary)' }}>
                                {r.used || 0}/{r.quantity} ({usagePct}%)
                              </span>
                            </div>
                            <div className="progress-bar" style={{ height: 4 }}>
                              <div className="progress-fill" style={{ width: `${usagePct}%`, background: usagePct >= 100 ? 'var(--success-400)' : 'var(--gradient-warm)' }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Volunteer Updates */}
                {updates.length > 0 ? (
                  <div>
                    <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>📋 Volunteer Updates ({updates.length})</h4>
                    <div className="flex flex-col gap-sm" style={{ maxHeight: 200, overflowY: 'auto' }}>
                      {updates.map(u => (
                        <div key={u.id} style={{ padding: 10, background: 'var(--bg-primary)', borderRadius: 8, fontSize: 12 }}>
                          <div className="flex items-center gap-sm">
                            <span style={{ fontWeight: 500 }}>{u.name}</span>
                            <span className="badge badge-primary" style={{ fontSize: 9 }}>{u.type}</span>
                            {u.quantity > 1 && <span style={{ color: 'var(--text-tertiary)' }}>×{u.quantity}</span>}
                            <span style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--text-tertiary)' }}>
                              {u.volunteerName || 'Volunteer'} • {u.createdAt?.toDate ? u.createdAt.toDate().toLocaleString() : 'Just now'}
                            </span>
                          </div>
                          {u.description && <p style={{ color: 'var(--text-secondary)', marginTop: 4 }}>{u.description}</p>}
                          {u.link && <a href={u.link} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-400)', marginTop: 2, display: 'block' }}>🔗 {u.link}</a>}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>No updates from volunteers yet.</p>
                )}
              </div>
            )}
          </div>
          );
         })}
      </div>

      {/* Create Task Modal */}
      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal modal-lg" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">Create New Task</span>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowCreate(false)}><X size={18} /></button>
            </div>
            <div className="modal-body flex flex-col gap-md">
              <div className="grid grid-2 gap-md">
                <div className="input-group">
                  <label className="input-label">Task Title *</label>
                  <input className="input-field" value={form.title} onChange={set('title')} placeholder="e.g., Food Distribution Drive" />
                </div>
                <div className="input-group">
                  <label className="input-label">Task Type *</label>
                  <select className="input-field" value={form.taskType} onChange={set('taskType')}>
                    {TASK_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div className="input-group">
                <label className="input-label">Description</label>
                <textarea className="input-field" value={form.description} onChange={set('description')} placeholder="Task details..." rows={2} />
              </div>
              <div className="input-group">
                <label className="input-label">Priority Weight (1-10)</label>
                <input className="input-field" type="number" min={1} max={10} value={form.priorityWeight} onChange={set('priorityWeight')} />
              </div>

              {/* Data Collection Form */}
              <div style={{ padding: 16, background: 'var(--bg-primary)', borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
                <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>📋 Data Collection Form (for volunteers)</h4>
                <div className="input-group">
                  <label className="input-label">Field names (comma-separated)</label>
                  <input className="input-field" value={form.dataFields} onChange={set('dataFields')} placeholder="Name, Age, Address, Income, Family Size..." />
                </div>
                <button className="btn btn-secondary btn-sm" onClick={handleGenerateDataForm} disabled={aiLoading} style={{ marginTop: 8 }}>
                  <Sparkles size={14} /> {aiLoading ? 'Generating...' : 'AI Generate Form'}
                </button>
                {dataFormSchema && <div style={{ marginTop: 8, fontSize: 12, color: 'var(--success-400)' }}>✓ Form generated: {dataFormSchema.fields?.length || 0} fields</div>}
              </div>

              {/* Resource Form */}
              <div style={{ padding: 16, background: 'var(--bg-primary)', borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
                <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>📦 Resource Management Form</h4>
                <div className="input-group">
                  <label className="input-label">Resource fields (comma-separated)</label>
                  <input className="input-field" value={form.resourceFields} onChange={set('resourceFields')} placeholder="Rice (kg), Water (liters), Medical Kits..." />
                </div>
                <button className="btn btn-secondary btn-sm" onClick={handleGenerateResourceForm} disabled={aiLoading} style={{ marginTop: 8 }}>
                  <Sparkles size={14} /> {aiLoading ? 'Generating...' : 'AI Generate Form'}
                </button>
                {resourceFormSchema && <div style={{ marginTop: 8, fontSize: 12, color: 'var(--success-400)' }}>✓ Form generated: {resourceFormSchema.fields?.length || 0} fields</div>}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleCreate} disabled={saving}>
                {saving ? <div className="loader-spinner" style={{ width: 18, height: 18, borderWidth: 2 }} /> : <><Save size={16} /> Create Task</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
