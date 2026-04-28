import { useState, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCollection, addDocument, updateDocument } from '../../hooks/useFirestore';
import { useNotification } from '../../contexts/NotificationContext';
import { parseExcelFile } from '../../services/excelParser';
import { analyzeResourceAllocation } from '../../services/aiService';
import { Plus, Upload, X, Package, Sparkles, ChevronDown, ChevronUp } from 'lucide-react';

export default function ResourceManager() {
  const { user } = useAuth();
  const notify = useNotification();
  const { data: tasks } = useCollection('tasks', [{ type: 'where', field: 'ngoId', op: '==', value: user?.uid || '' }]);
  const { data: resources } = useCollection('resources', [{ type: 'where', field: 'ngoId', op: '==', value: user?.uid || '' }]);
  const [expanded, setExpanded] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', quantity: '', taskId: '' });
  const [saving, setSaving] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const fileRef = useRef();

  const handleAddResource = async () => {
    if (!addForm.name.trim() || !addForm.quantity) { notify.warning('Fill name and quantity'); return; }
    setSaving(true);
    try {
      await addDocument('resources', { ngoId: user.uid, taskId: addForm.taskId || null, name: addForm.name, quantity: Number(addForm.quantity), used: 0 });
      notify.success('Resource added!');
      setAddForm({ name: '', quantity: '', taskId: '' });
      setShowAdd(false);
    } catch (err) { notify.error(err.message); }
    finally { setSaving(false); }
  };

  const handleExcel = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const { rows } = await parseExcelFile(file);
      let count = 0;
      for (const row of rows) {
        const name = row['Name'] || row['name'] || row['Resource'] || Object.values(row)[0];
        const qty = Number(row['Quantity'] || row['quantity'] || row['Qty'] || Object.values(row)[1]) || 0;
        if (name) { await addDocument('resources', { ngoId: user.uid, name: String(name), quantity: qty, used: 0 }); count++; }
      }
      notify.success(`${count} resources imported!`);
    } catch (err) { notify.error('Excel parse failed: ' + err.message); }
    e.target.value = '';
  };

  const handleAI = async () => {
    setAiLoading(true);
    try {
      const result = await analyzeResourceAllocation(resources, tasks);
      setAiResult(result);
      notify.success('AI analysis complete!');
    } catch (err) { notify.error('AI analysis failed: ' + err.message); }
    finally { setAiLoading(false); }
  };

  const getTaskResources = (taskId) => resources.filter(r => r.taskId === taskId);

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Resource Management</h1>
          <p className="page-subtitle">Track and manage resources across tasks</p>
        </div>
        <div className="flex gap-sm">
          <button className="btn btn-secondary" onClick={handleAI} disabled={aiLoading}><Sparkles size={16} /> {aiLoading ? 'Analyzing...' : 'AI Analyze'}</button>
          <input type="file" ref={fileRef} accept=".xlsx,.xls,.csv" onChange={handleExcel} hidden />
          <button className="btn btn-secondary" onClick={() => fileRef.current?.click()}><Upload size={16} /> Upload Excel</button>
          <button className="btn btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Add Resource</button>
        </div>
      </div>

      {/* AI Result */}
      {aiResult && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'var(--accent-400)' }}>
          <h4 style={{ fontSize: 14, marginBottom: 8 }}><Sparkles size={14} style={{ display: 'inline', marginRight: 4 }} />AI Analysis</h4>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>{aiResult.overallSummary}</p>
          {aiResult.optimizationSuggestions?.map((s, i) => <p key={i} style={{ fontSize: 12, color: 'var(--accent-400)', marginBottom: 4 }}>• {s}</p>)}
        </div>
      )}

      {/* Tasks with Resources */}
      <div className="flex flex-col gap-md">
        {tasks.length === 0 ? <div className="empty-state card">No tasks. Create tasks first in Task Management.</div> :
          tasks.map(task => {
            const taskRes = getTaskResources(task.id);
            const isExp = expanded === task.id;
            return (
              <div key={task.id} className="resource-card" style={{ flexDirection: 'column', alignItems: 'stretch', cursor: 'pointer' }} onClick={() => setExpanded(isExp ? null : task.id)}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-md">
                    <div className="metric-icon accent"><Package size={20} /></div>
                    <div>
                      <span style={{ fontWeight: 600 }}>{task.title}</span>
                      <span className="badge badge-accent" style={{ fontSize: 10, marginLeft: 8 }}>{task.taskType}</span>
                      <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{taskRes.length} resources</div>
                    </div>
                  </div>
                  {isExp ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </div>
                {isExp && (
                  <div className="animate-fade-in" style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
                    {taskRes.length === 0 ? <p style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>No resources assigned to this task.</p> :
                      <div className="grid grid-2 gap-sm">
                        {taskRes.map(r => (
                          <div key={r.id} style={{ padding: 12, background: 'var(--bg-primary)', borderRadius: 8, fontSize: 13 }}>
                            <div className="flex justify-between"><span style={{ fontWeight: 500 }}>{r.name}</span></div>
                            <div style={{ marginTop: 6 }}>
                              <span style={{ color: 'var(--success-400)' }}>Available: {r.quantity - (r.used || 0)}</span>
                              <span style={{ color: 'var(--text-tertiary)', marginLeft: 12 }}>Used: {r.used || 0}</span>
                            </div>
                            <div className="progress-bar" style={{ marginTop: 6 }}>
                              <div className="progress-fill" style={{ width: `${r.quantity > 0 ? ((r.used || 0) / r.quantity) * 100 : 0}%`, background: 'var(--gradient-warm)' }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    }
                  </div>
                )}
              </div>
            );
          })}

        {/* Unassigned Resources */}
        {resources.filter(r => !r.taskId).length > 0 && (
          <div className="card">
            <h4 style={{ fontSize: 14, marginBottom: 12 }}>Unassigned Resources</h4>
            <div className="grid grid-3 gap-sm">
              {resources.filter(r => !r.taskId).map(r => (
                <div key={r.id} style={{ padding: 10, background: 'var(--bg-primary)', borderRadius: 8, fontSize: 13 }}>
                  <span style={{ fontWeight: 500 }}>{r.name}</span> — <span style={{ color: 'var(--success-400)' }}>{r.quantity}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add Resource Modal */}
      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header"><span className="modal-title">Add Resource</span><button className="btn btn-ghost btn-icon" onClick={() => setShowAdd(false)}><X size={18} /></button></div>
            <div className="modal-body flex flex-col gap-md">
              <div className="input-group"><label className="input-label">Resource Name</label><input className="input-field" value={addForm.name} onChange={e => setAddForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g., Rice, Vaccines" /></div>
              <div className="input-group"><label className="input-label">Quantity</label><input className="input-field" type="number" value={addForm.quantity} onChange={e => setAddForm(p => ({ ...p, quantity: e.target.value }))} placeholder="100" min={0} /></div>
              <div className="input-group"><label className="input-label">Assign to Task (optional)</label>
                <select className="input-field" value={addForm.taskId} onChange={e => setAddForm(p => ({ ...p, taskId: e.target.value }))}>
                  <option value="">Unassigned</option>
                  {tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleAddResource} disabled={saving}>{saving ? 'Saving...' : 'Add Resource'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
