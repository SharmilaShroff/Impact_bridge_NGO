import { useState, useEffect } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { addDocument } from '../../hooks/useFirestore';
import DynamicFormRenderer from '../../components/forms/DynamicFormRenderer';
import { Users, Building2, ClipboardList, ArrowRight, ArrowLeft, CheckCircle2 } from 'lucide-react';

export default function PublicPortal() {
  const [step, setStep] = useState(1);
  const [ngos, setNgos] = useState([]);
  const [selectedNgo, setSelectedNgo] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const fetchNGOs = async () => {
      const q = query(collection(db, 'users'), where('role', '==', 'ngo'));
      const snap = await getDocs(q);
      setNgos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    };
    fetchNGOs();
  }, []);

  const handleSelectNgo = async (ngo) => {
    setSelectedNgo(ngo);
    setLoading(true);
    const q = query(collection(db, 'tasks'), where('ngoId', '==', ngo.id), where('status', '==', 'open'));
    const snap = await getDocs(q);
    setTasks(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(t => t.dataCollectionForm?.fields?.length > 0));
    setLoading(false);
    setStep(2);
  };

  const handleSelectTask = (task) => {
    setSelectedTask(task);
    setStep(3);
  };

  const handleSubmit = async (formData) => {
    setLoading(true);
    try {
      await addDocument('formSubmissions', {
        taskId: selectedTask.id,
        ngoId: selectedNgo.id,
        submittedBy: 'public',
        submitterType: 'public',
        data: formData,
        priorityScore: 0,
      });
      setSubmitted(true);
    } catch (err) {
      alert('Submission failed: ' + err.message);
    } finally { setLoading(false); }
  };

  if (submitted) {
    return (
      <div className="landing-page">
        <div className="animate-fade-in-up" style={{ textAlign: 'center' }}>
          <CheckCircle2 size={72} style={{ color: 'var(--success-400)', marginBottom: 24 }} />
          <h1 className="heading-2" style={{ marginBottom: 12 }}>Thank You!</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 16, marginBottom: 32 }}>Your data has been submitted successfully.</p>
          <button className="btn btn-primary btn-lg" onClick={() => { setSubmitted(false); setStep(1); setSelectedNgo(null); setSelectedTask(null); }}>
            Submit Another Response
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="landing-page" style={{ justifyContent: 'flex-start', paddingTop: 60 }}>
      <div style={{ width: '100%', maxWidth: 700 }}>
        {/* Header */}
        <div className="animate-fade-in-up" style={{ textAlign: 'center', marginBottom: 32 }}>
          <Users size={48} style={{ color: 'var(--accent-400)', marginBottom: 16 }} />
          <h1 className="heading-2">Public Data Submission</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>No login required — help NGOs by submitting your data</p>
          <div className="flex justify-center gap-md" style={{ marginTop: 16 }}>
            {[1, 2, 3].map(s => (
              <div key={s} style={{ width: 40, height: 4, borderRadius: 2, background: step >= s ? 'var(--primary-500)' : 'var(--border-subtle)', transition: 'background 0.3s' }} />
            ))}
          </div>
        </div>

        {/* Step 1: Select NGO */}
        {step === 1 && (
          <div className="animate-fade-in-up">
            <h3 className="heading-4" style={{ marginBottom: 16 }}>Select an NGO</h3>
            {ngos.length === 0 ? <div className="empty-state card">No NGOs registered yet.</div> :
              <div className="flex flex-col gap-md">
                {ngos.map(ngo => (
                  <div key={ngo.id} className="card" style={{ cursor: 'pointer' }} onClick={() => handleSelectNgo(ngo)}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-md">
                        <div className="metric-icon primary"><Building2 size={20} /></div>
                        <div>
                          <span style={{ fontWeight: 600 }}>{ngo.name}</span>
                          <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{ngo.purpose || ngo.description || 'NGO'}</div>
                        </div>
                      </div>
                      <ArrowRight size={18} style={{ color: 'var(--text-tertiary)' }} />
                    </div>
                  </div>
                ))}
              </div>
            }
          </div>
        )}

        {/* Step 2: Select Task */}
        {step === 2 && (
          <div className="animate-fade-in-up">
            <button className="btn btn-ghost" onClick={() => setStep(1)} style={{ marginBottom: 16 }}><ArrowLeft size={16} /> Back to NGOs</button>
            <h3 className="heading-4" style={{ marginBottom: 16 }}>Select a Task — {selectedNgo?.name}</h3>
            {loading ? <div className="loader"><div className="loader-spinner" /></div> :
             tasks.length === 0 ? <div className="empty-state card">No tasks with forms available.</div> :
              <div className="flex flex-col gap-md">
                {tasks.map(task => (
                  <div key={task.id} className="card" style={{ cursor: 'pointer' }} onClick={() => handleSelectTask(task)}>
                    <div className="flex items-center justify-between">
                      <div>
                        <span style={{ fontWeight: 600 }}>{task.title}</span>
                        <span className="badge badge-accent" style={{ fontSize: 10, marginLeft: 8 }}>{task.taskType}</span>
                        <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>{task.description || 'Fill out the data collection form'}</div>
                      </div>
                      <ArrowRight size={18} style={{ color: 'var(--text-tertiary)' }} />
                    </div>
                  </div>
                ))}
              </div>
            }
          </div>
        )}

        {/* Step 3: Fill Form */}
        {step === 3 && selectedTask && (
          <div className="animate-fade-in-up">
            <button className="btn btn-ghost" onClick={() => setStep(2)} style={{ marginBottom: 16 }}><ArrowLeft size={16} /> Back to Tasks</button>
            <div className="card">
              <h3 className="heading-4" style={{ marginBottom: 4 }}>{selectedTask.dataCollectionForm?.formTitle || selectedTask.title}</h3>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 20 }}>{selectedTask.dataCollectionForm?.formDescription || 'Please fill out all required fields.'}</p>
              <DynamicFormRenderer
                fields={selectedTask.dataCollectionForm.fields}
                onSubmit={handleSubmit}
                submitLabel="Submit Data"
                loading={loading}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
