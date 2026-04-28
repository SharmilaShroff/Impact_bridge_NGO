import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCollection, updateDocument, addDocument } from '../../hooks/useFirestore';
import { useNotification } from '../../contexts/NotificationContext';
import { Briefcase, CheckCircle2, XCircle, Calendar, Package, ArrowRight, Plus, FileText, Link2, Box, Trash2, Upload, Send } from 'lucide-react';
import { serverTimestamp } from 'firebase/firestore';

export default function WorkSection() {
  const { user, userData } = useAuth();
  const notify = useNotification();
  const { data: allTasks } = useCollection('tasks', []);
  const { data: resources } = useCollection('resources', []);
  const { data: taskUpdates } = useCollection('task_updates', []);
  const [acceptDate, setAcceptDate] = useState('');
  const [acceptingId, setAcceptingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [expandedTask, setExpandedTask] = useState(null);

  // Resource update form
  const [newUpdate, setNewUpdate] = useState({ type: 'material', name: '', description: '', link: '', quantity: 1 });

  const openTasks = allTasks.filter(t => t.status === 'open').sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0));
  const myTasks = allTasks.filter(t => t.assignedTo === user?.uid && ['assigned', 'in_progress'].includes(t.status));

  // Get updates for a specific task
  const getTaskUpdates = (taskId) => taskUpdates.filter(u => u.taskId === taskId).sort((a, b) => {
    const aTime = a.createdAt?.toDate?.() || new Date(0);
    const bTime = b.createdAt?.toDate?.() || new Date(0);
    return bTime - aTime;
  });

  // Get task resources
  const getTaskResources = (taskId) => resources.filter(r => r.taskId === taskId);

  // Calculate dynamic progress based on resource updates
  const calcProgress = (taskId) => {
    const updates = getTaskUpdates(taskId);
    const taskRes = getTaskResources(taskId);
    
    if (updates.length === 0 && taskRes.length === 0) return 0;

    let score = 0;
    let total = 0;

    // Progress from resource usage (each resource contributes proportionally)
    if (taskRes.length > 0) {
      for (const r of taskRes) {
        const usagePct = r.quantity > 0 ? Math.min(1, (r.used || 0) / r.quantity) : 0;
        score += usagePct;
        total += 1;
      }
    }

    // Progress from updates (each update adds incremental progress)
    if (updates.length > 0) {
      // Each update contributes to progress, capped at a reasonable amount
      const updateContribution = Math.min(updates.length / Math.max(5, updates.length), 1);
      score += updateContribution;
      total += 1;
    }

    if (total === 0) return 0;
    return Math.round((score / total) * 100);
  };

  const handleAccept = async (taskId) => {
    if (!acceptDate) { notify.warning('Select a completion date'); return; }
    setSaving(true);
    try {
      await updateDocument('tasks', taskId, {
        status: 'assigned',
        assignedTo: user.uid,
        assignedVolunteerName: userData?.name || user.email,
        completionDate: new Date(acceptDate),
        progress: 0,
      });
      notify.success('Task accepted!');
      setAcceptingId(null);
      setAcceptDate('');
    } catch (err) { notify.error(err.message); }
    finally { setSaving(false); }
  };

  const handleReject = () => {
    setAcceptingId(null);
    notify.info('Task skipped. Next volunteer will get access.');
  };

  // Submit a resource/document/link/material update
  const handleSubmitUpdate = async (taskId) => {
    if (!newUpdate.name.trim()) { notify.warning('Enter a name for the update'); return; }
    setSaving(true);
    try {
      // Add the update entry
      await addDocument('task_updates', {
        taskId,
        volunteerId: user.uid,
        volunteerName: userData?.name || user.email,
        type: newUpdate.type,
        name: newUpdate.name,
        description: newUpdate.description,
        link: newUpdate.link,
        quantity: Number(newUpdate.quantity) || 1,
      });

      // If it's a material/resource type, also update resource quantities
      if (newUpdate.type === 'material') {
        const taskRes = getTaskResources(taskId);
        const matchingRes = taskRes.find(r => r.name.toLowerCase().includes(newUpdate.name.toLowerCase()));
        if (matchingRes) {
          const newUsed = (matchingRes.used || 0) + (Number(newUpdate.quantity) || 1);
          await updateDocument('resources', matchingRes.id, { used: newUsed });
        }
      }

      // Recalculate and sync progress to task
      const newProgress = calcProgress(taskId);
      await updateDocument('tasks', taskId, {
        status: newProgress >= 100 ? 'completed' : 'in_progress',
        progress: Math.min(100, newProgress),
        ...(newProgress >= 100 ? { completedAt: serverTimestamp() } : {}),
      });

      notify.success('Update submitted!');
      setNewUpdate({ type: 'material', name: '', description: '', link: '', quantity: 1 });

      if (newProgress >= 100) {
        notify.success('🎉 Task completed! Great work!');
      }
    } catch (err) { notify.error(err.message); }
    finally { setSaving(false); }
  };

  // Update resource usage directly
  const handleResourceUsageUpdate = async (taskId, resourceId, usedAmount) => {
    setSaving(true);
    try {
      const res = resources.find(r => r.id === resourceId);
      if (!res) return;
      const newUsed = Math.min(res.quantity, Math.max(0, usedAmount));
      await updateDocument('resources', resourceId, { used: newUsed });

      // Recalculate and sync progress
      // We need to wait a tick for Firestore to propagate, so calculate manually
      const taskRes = getTaskResources(taskId).map(r =>
        r.id === resourceId ? { ...r, used: newUsed } : r
      );
      const updates = getTaskUpdates(taskId);

      let score = 0, total = 0;
      for (const r of taskRes) {
        score += r.quantity > 0 ? Math.min(1, (r.used || 0) / r.quantity) : 0;
        total += 1;
      }
      if (updates.length > 0) {
        score += Math.min(updates.length / Math.max(5, updates.length), 1);
        total += 1;
      }
      const newProgress = total > 0 ? Math.round((score / total) * 100) : 0;

      await updateDocument('tasks', taskId, {
        status: newProgress >= 100 ? 'completed' : 'in_progress',
        progress: Math.min(100, newProgress),
        ...(newProgress >= 100 ? { completedAt: serverTimestamp() } : {}),
      });

      notify.success('Resource updated!');
    } catch (err) { notify.error(err.message); }
    finally { setSaving(false); }
  };

  // Mark task complete manually
  const handleMarkComplete = async (taskId) => {
    setSaving(true);
    try {
      await updateDocument('tasks', taskId, {
        status: 'completed',
        progress: 100,
        completedAt: serverTimestamp(),
      });
      notify.success('🎉 Task marked as completed!');
    } catch (err) { notify.error(err.message); }
    finally { setSaving(false); }
  };

  const UPDATE_TYPES = [
    { value: 'material', label: 'Material / Supply', icon: Box },
    { value: 'document', label: 'Document', icon: FileText },
    { value: 'link', label: 'Link / Reference', icon: Link2 },
  ];

  const getTypeIcon = (type) => {
    const t = UPDATE_TYPES.find(u => u.value === type);
    return t ? t.icon : Box;
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title"><Briefcase size={28} style={{ display: 'inline', marginRight: 8 }} />Work</h1>
          <p className="page-subtitle">Accept tasks, update resources, and track your work</p>
        </div>
      </div>

      {/* My Active Tasks */}
      {myTasks.length > 0 && (
        <div style={{ marginBottom: 32 }}>
          <h3 className="heading-4" style={{ marginBottom: 12 }}>My Active Tasks</h3>
          <div className="flex flex-col gap-md">
            {myTasks.map(task => {
              const progress = calcProgress(task.id);
              const taskRes = getTaskResources(task.id);
              const updates = getTaskUpdates(task.id);
              const isExpanded = expandedTask === task.id;

              return (
                <div key={task.id} className="card" style={{ overflow: 'hidden' }}>
                  {/* Task Header */}
                  <div
                    className="flex items-center justify-between"
                    style={{ marginBottom: 12, cursor: 'pointer' }}
                    onClick={() => setExpandedTask(isExpanded ? null : task.id)}
                  >
                    <div>
                      <span style={{ fontWeight: 600 }}>{task.title}</span>
                      <span className="badge badge-accent" style={{ fontSize: 10, marginLeft: 8 }}>{task.taskType}</span>
                      <span className="badge badge-warning" style={{ fontSize: 10, marginLeft: 4 }}>{task.status}</span>
                    </div>
                    <div className="flex items-center gap-sm">
                      <span style={{ fontSize: 13, fontWeight: 700, color: progress >= 100 ? 'var(--success-400)' : 'var(--primary-400)' }}>
                        {progress}%
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                        {isExpanded ? '▲' : '▼'}
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="progress-bar" style={{ marginBottom: isExpanded ? 0 : 0 }}>
                    <div
                      className="progress-fill"
                      style={{
                        width: `${progress}%`,
                        background: progress >= 100 ? 'var(--success-400)' : progress >= 50 ? 'var(--gradient-primary)' : 'var(--gradient-warm)',
                        transition: 'width 0.6s ease',
                      }}
                    />
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>
                    {taskRes.length} resources • {updates.length} updates submitted
                  </div>

                  {/* Expanded Section */}
                  {isExpanded && (
                    <div className="animate-fade-in" style={{ marginTop: 16 }}>

                      {/* Resource Usage Section */}
                      {taskRes.length > 0 && (
                        <div style={{ marginBottom: 20, padding: 16, background: 'var(--bg-primary)', borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
                          <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Package size={16} /> Task Resources
                          </h4>
                          <div className="flex flex-col gap-sm">
                            {taskRes.map(r => {
                              const usagePct = r.quantity > 0 ? Math.round(((r.used || 0) / r.quantity) * 100) : 0;
                              return (
                                <div key={r.id} style={{ padding: 12, background: 'var(--bg-secondary)', borderRadius: 8 }}>
                                  <div className="flex items-center justify-between" style={{ marginBottom: 6 }}>
                                    <span style={{ fontWeight: 500, fontSize: 13 }}>{r.name}</span>
                                    <span style={{ fontSize: 12, color: usagePct >= 100 ? 'var(--success-400)' : 'var(--text-secondary)' }}>
                                      {r.used || 0} / {r.quantity} used ({usagePct}%)
                                    </span>
                                  </div>
                                  <div className="progress-bar" style={{ marginBottom: 8, height: 6 }}>
                                    <div className="progress-fill" style={{ width: `${usagePct}%`, background: usagePct >= 100 ? 'var(--success-400)' : 'var(--gradient-warm)' }} />
                                  </div>
                                  <div className="flex items-center gap-sm">
                                    <input
                                      className="input-field"
                                      type="number"
                                      min={0}
                                      max={r.quantity}
                                      value={r.used || 0}
                                      onChange={e => handleResourceUsageUpdate(task.id, r.id, Number(e.target.value))}
                                      style={{ width: 100, padding: '4px 8px', fontSize: 13 }}
                                    />
                                    <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                                      Remaining: {r.quantity - (r.used || 0)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Add Update Section */}
                      <div style={{ marginBottom: 20, padding: 16, background: 'var(--bg-primary)', borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
                        <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Plus size={16} /> Add Resource Update
                        </h4>
                        <div className="grid grid-2 gap-sm" style={{ marginBottom: 8 }}>
                          <div className="input-group">
                            <label className="input-label">Type</label>
                            <select
                              className="input-field"
                              value={newUpdate.type}
                              onChange={e => setNewUpdate(p => ({ ...p, type: e.target.value }))}
                            >
                              {UPDATE_TYPES.map(t => (
                                <option key={t.value} value={t.value}>{t.label}</option>
                              ))}
                            </select>
                          </div>
                          <div className="input-group">
                            <label className="input-label">Name *</label>
                            <input
                              className="input-field"
                              value={newUpdate.name}
                              onChange={e => setNewUpdate(p => ({ ...p, name: e.target.value }))}
                              placeholder="e.g., Rice bags delivered"
                            />
                          </div>
                        </div>
                        <div className="input-group" style={{ marginBottom: 8 }}>
                          <label className="input-label">Description</label>
                          <input
                            className="input-field"
                            value={newUpdate.description}
                            onChange={e => setNewUpdate(p => ({ ...p, description: e.target.value }))}
                            placeholder="Details about the update..."
                          />
                        </div>
                        <div className="grid grid-2 gap-sm" style={{ marginBottom: 12 }}>
                          {newUpdate.type === 'link' && (
                            <div className="input-group">
                              <label className="input-label">URL / Link</label>
                              <input
                                className="input-field"
                                value={newUpdate.link}
                                onChange={e => setNewUpdate(p => ({ ...p, link: e.target.value }))}
                                placeholder="https://..."
                              />
                            </div>
                          )}
                          {newUpdate.type === 'material' && (
                            <div className="input-group">
                              <label className="input-label">Quantity</label>
                              <input
                                className="input-field"
                                type="number"
                                min={1}
                                value={newUpdate.quantity}
                                onChange={e => setNewUpdate(p => ({ ...p, quantity: e.target.value }))}
                              />
                            </div>
                          )}
                        </div>
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSubmitUpdate(task.id)}
                          disabled={saving}
                        >
                          <Send size={14} /> {saving ? 'Submitting...' : 'Submit Update'}
                        </button>
                      </div>

                      {/* Update History */}
                      {updates.length > 0 && (
                        <div style={{ padding: 16, background: 'var(--bg-primary)', borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
                          <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>📋 Update History ({updates.length})</h4>
                          <div className="flex flex-col gap-sm" style={{ maxHeight: 200, overflowY: 'auto' }}>
                            {updates.map(u => {
                              const TypeIcon = getTypeIcon(u.type);
                              return (
                                <div key={u.id} style={{ padding: 10, background: 'var(--bg-secondary)', borderRadius: 8, fontSize: 13 }}>
                                  <div className="flex items-center gap-sm">
                                    <TypeIcon size={14} style={{ color: 'var(--primary-400)', flexShrink: 0 }} />
                                    <span style={{ fontWeight: 500 }}>{u.name}</span>
                                    <span className="badge badge-primary" style={{ fontSize: 9 }}>{u.type}</span>
                                    {u.quantity > 1 && <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>×{u.quantity}</span>}
                                  </div>
                                  {u.description && <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, marginLeft: 22 }}>{u.description}</p>}
                                  {u.link && (
                                    <a href={u.link} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: 'var(--accent-400)', marginTop: 2, marginLeft: 22, display: 'block' }}>
                                      🔗 {u.link}
                                    </a>
                                  )}
                                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 4, marginLeft: 22 }}>
                                    {u.createdAt?.toDate ? u.createdAt.toDate().toLocaleString() : 'Just now'}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Mark Complete */}
                      <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-success"
                          onClick={() => handleMarkComplete(task.id)}
                          disabled={saving}
                        >
                          <CheckCircle2 size={16} /> Mark as Complete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Available Tasks */}
      <h3 className="heading-4" style={{ marginBottom: 12 }}>Available Tasks (Priority Order)</h3>
      {openTasks.length === 0 ? (
        <div className="empty-state card">No available tasks at the moment.</div>
      ) : (
        <div className="flex flex-col gap-md">
          {openTasks.map((task, i) => (
            <div key={task.id} className="card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-md">
                  <span style={{ width: 32, height: 32, borderRadius: '50%', fontSize: 14, fontWeight: 700, background: i === 0 ? 'var(--gradient-warm)' : 'var(--gradient-primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</span>
                  <div>
                    <span style={{ fontWeight: 600 }}>{task.title}</span>
                    <span className="badge badge-accent" style={{ fontSize: 10, marginLeft: 8 }}>{task.taskType}</span>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>{task.description || 'No description'}</div>
                  </div>
                </div>
                <div className="flex items-center gap-sm">
                  <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary-400)' }}>{task.priorityScore || 0}</span>
                  {acceptingId === task.id ? (
                    <div className="flex items-center gap-sm animate-fade-in">
                      <input type="date" className="input-field" style={{ width: 160, padding: '6px 10px' }} value={acceptDate} onChange={e => setAcceptDate(e.target.value)} />
                      <button className="btn btn-success btn-sm" onClick={() => handleAccept(task.id)} disabled={saving}><CheckCircle2 size={14} /> Accept</button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleReject()}><XCircle size={14} /></button>
                    </div>
                  ) : (
                    <button className="btn btn-primary btn-sm" onClick={() => setAcceptingId(task.id)}>Accept <ArrowRight size={14} /></button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
