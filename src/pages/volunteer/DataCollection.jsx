import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCollection, addDocument } from '../../hooks/useFirestore';
import { useNotification } from '../../contexts/NotificationContext';
import DynamicFormRenderer from '../../components/forms/DynamicFormRenderer';
import { ClipboardList, ChevronDown, ChevronUp, CheckCircle2 } from 'lucide-react';

export default function DataCollection() {
  const { user } = useAuth();
  const notify = useNotification();
  const { data: tasks } = useCollection('tasks', []);
  const [expanded, setExpanded] = useState(null);
  const [saving, setSaving] = useState(false);

  // Show tasks that have data collection forms and are assigned to this volunteer or open
  const availableTasks = tasks.filter(t => t.dataCollectionForm?.fields?.length > 0 && (t.assignedTo === user?.uid || t.status === 'open'));

  const handleSubmit = async (taskId, task, formData) => {
    setSaving(true);
    try {
      await addDocument('formSubmissions', {
        taskId,
        ngoId: task.ngoId,
        submittedBy: user.uid,
        submitterName: user.displayName || user.email,
        submitterType: 'volunteer',
        data: formData,
        priorityScore: 0,
      });
      notify.success('Data submitted successfully!');
      setExpanded(null);
    } catch (err) { notify.error('Submission failed: ' + err.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title"><ClipboardList size={28} style={{ display: 'inline', marginRight: 8 }} />Data Collection</h1>
          <p className="page-subtitle">Fill out data collection forms created by NGOs</p>
        </div>
      </div>

      {availableTasks.length === 0 ? (
        <div className="empty-state card">No data collection forms available at the moment.</div>
      ) : (
        <div className="flex flex-col gap-md">
          {availableTasks.map(task => {
            const isExp = expanded === task.id;
            return (
              <div key={task.id} className="card">
                <div className="flex items-center justify-between" style={{ cursor: 'pointer' }} onClick={() => setExpanded(isExp ? null : task.id)}>
                  <div>
                    <span style={{ fontWeight: 600 }}>{task.title}</span>
                    <span className="badge badge-accent" style={{ fontSize: 10, marginLeft: 8 }}>{task.taskType}</span>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>
                      {task.dataCollectionForm?.formTitle || 'Data Collection Form'} • {task.dataCollectionForm?.fields?.length || 0} fields
                    </div>
                  </div>
                  {isExp ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </div>
                {isExp && (
                  <div className="animate-fade-in" style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
                    {task.dataCollectionForm?.formDescription && (
                      <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>{task.dataCollectionForm.formDescription}</p>
                    )}
                    <DynamicFormRenderer
                      fields={task.dataCollectionForm.fields}
                      onSubmit={(data) => handleSubmit(task.id, task, data)}
                      submitLabel="Submit Data"
                      loading={saving}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
