import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCollection, addDocument, updateDocument } from '../../hooks/useFirestore';
import { useNotification } from '../../contexts/NotificationContext';
import { generateFormula, recalculateScores } from '../../services/priorityEngine';
import { generatePriorityFormula } from '../../services/aiService';
import { Shield, Sparkles, ChevronDown, ChevronUp, Plus, X, Trash2, Zap, BarChart3, Trophy, AlertTriangle } from 'lucide-react';

export default function PriorityQueue() {
  const { user } = useAuth();
  const notify = useNotification();
  const { data: tasks } = useCollection('tasks', [{ type: 'where', field: 'ngoId', op: '==', value: user?.uid || '' }]);
  const { data: resources } = useCollection('resources', [{ type: 'where', field: 'ngoId', op: '==', value: user?.uid || '' }]);
  const { data: taskUpdates } = useCollection('task_updates', []);
  const [expanded, setExpanded] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [priorityResult, setPriorityResult] = useState(null);

  // Per-task criteria editing
  const [editingTask, setEditingTask] = useState(null);
  const [criteria, setCriteria] = useState([{ name: '', weight: 5 }]);
  const [taskCriteriaMap, setTaskCriteriaMap] = useState({});

  // Add a new empty condition row
  const addCondition = () => setCriteria(prev => [...prev, { name: '', weight: 5 }]);

  // Remove a condition row
  const removeCondition = (index) => setCriteria(prev => prev.filter((_, i) => i !== index));

  // Update a condition field
  const updateCondition = (index, field, value) => {
    setCriteria(prev => prev.map((c, i) => i === index ? { ...c, [field]: field === 'weight' ? Number(value) : value } : c));
  };

  // Save criteria for a task and generate formula via AI
  const handleSaveCriteria = async (taskId) => {
    const validCriteria = criteria.filter(c => c.name.trim());
    if (validCriteria.length === 0) { notify.warning('Add at least one priority condition'); return; }
    setAiLoading(true);
    try {
      // Generate formula via AI
      const formulaResult = await generatePriorityFormula(validCriteria);

      // Store criteria on the task
      await updateDocument('tasks', taskId, {
        priorityCriteria: validCriteria,
        priorityFormula: formulaResult,
      });

      setTaskCriteriaMap(prev => ({
        ...prev,
        [taskId]: { conditions: validCriteria, formula: formulaResult },
      }));

      notify.success('Priority criteria saved & formula generated!');
      setEditingTask(null);
    } catch (err) { notify.error('Failed: ' + err.message); }
    finally { setAiLoading(false); }
  };

  // Start editing criteria for a task
  const startEditCriteria = (task) => {
    const existing = taskCriteriaMap[task.id]?.conditions || task.priorityCriteria;
    if (existing && existing.length > 0) {
      setCriteria(existing.map(c => ({ name: c.name, weight: c.weight })));
    } else {
      setCriteria([{ name: '', weight: 5 }]);
    }
    setEditingTask(task.id);
  };

  // Generate AI priority ranking for all tasks
  const handleGeneratePriorityList = async () => {
    setAiLoading(true);
    try {
      // Build task data with criteria context
      const taskData = tasks.map(t => {
        const taskRes = resources.filter(r => r.taskId === t.id);
        const updates = taskUpdates.filter(u => u.taskId === t.id);
        const taskCriteria = taskCriteriaMap[t.id]?.conditions || t.priorityCriteria || [];
        const totalResources = taskRes.reduce((sum, r) => sum + (r.quantity || 0), 0);
        const usedResources = taskRes.reduce((sum, r) => sum + (r.used || 0), 0);

        return {
          id: t.id,
          title: t.title,
          taskType: t.taskType,
          description: t.description || '',
          status: t.status,
          progress: t.progress || 0,
          priorityWeight: t.priorityWeight || 5,
          criteria: taskCriteria,
          resourceCount: taskRes.length,
          totalResources,
          usedResources,
          resourceUsagePct: totalResources > 0 ? Math.round((usedResources / totalResources) * 100) : 0,
          updateCount: updates.length,
          assignedTo: t.assignedVolunteerName || null,
          createdAt: t.createdAt?.toDate ? t.createdAt.toDate().toISOString() : null,
        };
      });

      // Collect all unique criteria across tasks
      const allCriteria = {};
      taskData.forEach(t => {
        (t.criteria || []).forEach(c => {
          if (c.name && !allCriteria[c.name]) {
            allCriteria[c.name] = c.weight;
          }
        });
      });

      const { callAI } = await import('../../services/aiService');

      const prompt = `You are a priority scoring and ranking engine for an NGO resource allocation system.

Given these tasks with their details and priority criteria:

${JSON.stringify(taskData, null, 2)}

The NGO has defined these priority criteria across tasks:
${Object.keys(allCriteria).length > 0 ? JSON.stringify(allCriteria, null, 2) : 'Default criteria: task urgency, resource needs, progress status, and impact potential.'}

Analyze each task and generate a priority ranking. Consider:
1. The custom priority criteria defined by the NGO for each task (higher weight = more important)
2. Resource utilization and gaps
3. Task progress and status
4. Overall urgency and impact

Return a JSON object:
{
  "rankedTasks": [
    {
      "id": "<task_id>",
      "rank": <1-based rank>,
      "score": <0-100>,
      "breakdown": {
        "<criterion_name>": <partial_score 0-100>
      },
      "reasoning": "<1-2 sentence explanation of why this task has this priority>"
    }
  ],
  "summary": "<overall summary of the priority analysis>",
  "recommendations": ["<actionable recommendation 1>", "<recommendation 2>"]
}

IMPORTANT: Rank from highest priority (rank 1) to lowest. Score should be 0-100 where 100 is most urgent.`;

      const result = await callAI(prompt, { json: true, temperature: 0.2 });
      setPriorityResult(result);

      // Update task scores in Firestore
      if (result.rankedTasks) {
        for (const ranked of result.rankedTasks) {
          const task = tasks.find(t => t.id === ranked.id);
          if (task) {
            await updateDocument('tasks', ranked.id, {
              priorityScore: ranked.score,
              priorityRank: ranked.rank,
              scoreBreakdown: ranked.breakdown || {},
              scoreReasoning: ranked.reasoning || '',
            });
          }
        }
      }

      notify.success('AI Priority ranking generated & saved!');
    } catch (err) { notify.error('Priority generation failed: ' + err.message); }
    finally { setAiLoading(false); }
  };

  // Sort tasks by priority score
  const sortedTasks = [...tasks].sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0));

  // Get ranked data for a task
  const getRankedData = (taskId) => {
    if (!priorityResult?.rankedTasks) return null;
    return priorityResult.rankedTasks.find(r => r.id === taskId);
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title"><Shield size={28} style={{ display: 'inline', marginRight: 8 }} />Priority Queue</h1>
          <p className="page-subtitle">Define criteria per task, then generate AI-powered priority rankings</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={handleGeneratePriorityList}
          disabled={aiLoading}
          id="generate-priority-btn"
        >
          <Sparkles size={16} /> {aiLoading ? 'Generating...' : 'Generate AI Priority List'}
        </button>
      </div>

      {/* AI Summary & Recommendations */}
      {priorityResult && (
        <div className="card" style={{ marginBottom: 24, borderLeft: '4px solid var(--accent-400)' }}>
          <div className="flex items-center gap-sm" style={{ marginBottom: 12 }}>
            <BarChart3 size={18} style={{ color: 'var(--accent-400)' }} />
            <h3 style={{ fontSize: 16, fontWeight: 700 }}>AI Priority Analysis</h3>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>{priorityResult.summary}</p>
          {priorityResult.recommendations?.length > 0 && (
            <div style={{ padding: 12, background: 'var(--bg-primary)', borderRadius: 8 }}>
              <h4 style={{ fontSize: 12, fontWeight: 600, marginBottom: 8, color: 'var(--warning-400)' }}>
                <AlertTriangle size={14} style={{ display: 'inline', marginRight: 4 }} />Recommendations
              </h4>
              {priorityResult.recommendations.map((rec, i) => (
                <p key={i} style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>• {rec}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Task Priority List */}
      {sortedTasks.length === 0 ? (
        <div className="empty-state card">No tasks created yet. Go to Task Management to create tasks first.</div>
      ) : (
        <div className="flex flex-col gap-md">
          {sortedTasks.map((task, index) => {
            const isExp = expanded === task.id;
            const isEditing = editingTask === task.id;
            const rankedData = getRankedData(task.id);
            const hasCriteria = (taskCriteriaMap[task.id]?.conditions || task.priorityCriteria || []).length > 0;
            const savedCriteria = taskCriteriaMap[task.id]?.conditions || task.priorityCriteria || [];
            const savedFormula = taskCriteriaMap[task.id]?.formula || task.priorityFormula || null;

            return (
              <div key={task.id} className="card" style={{ overflow: 'hidden' }}>
                {/* Task Header */}
                <div
                  className="flex items-center justify-between"
                  style={{ cursor: 'pointer' }}
                  onClick={() => setExpanded(isExp ? null : task.id)}
                >
                  <div className="flex items-center gap-md">
                    {/* Rank Badge */}
                    <span style={{
                      width: 36, height: 36, borderRadius: '50%', fontSize: 14, fontWeight: 700,
                      background: index === 0 ? 'var(--gradient-warm)' : index < 3 ? 'var(--gradient-primary)' : 'var(--bg-tertiary)',
                      color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }}>
                      {rankedData?.rank || index + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-sm">
                        <span style={{ fontWeight: 600, fontSize: 15 }}>{task.title}</span>
                        <span className="badge badge-accent" style={{ fontSize: 10 }}>{task.taskType}</span>
                        <span className={`badge ${task.status === 'completed' ? 'badge-success' : task.status === 'open' ? 'badge-primary' : 'badge-warning'}`} style={{ fontSize: 10 }}>{task.status}</span>
                        {hasCriteria && <span className="badge badge-success" style={{ fontSize: 9 }}>✓ Criteria Set</span>}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>
                        {task.description || 'No description'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-md">
                    {/* Score Display */}
                    <div style={{ textAlign: 'center' }}>
                      <div style={{
                        fontSize: 22, fontWeight: 800,
                        color: (task.priorityScore || 0) >= 70 ? 'var(--error-400)' : (task.priorityScore || 0) >= 40 ? 'var(--warning-400)' : 'var(--success-400)',
                      }}>
                        {task.priorityScore || 0}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 1 }}>Score</div>
                    </div>
                    <span style={{ fontSize: 14, color: 'var(--text-tertiary)' }}>{isExp ? '▲' : '▼'}</span>
                  </div>
                </div>

                {/* Reasoning from AI */}
                {rankedData?.reasoning && (
                  <div style={{ marginTop: 8, padding: '8px 12px', background: 'var(--bg-primary)', borderRadius: 8, fontSize: 12, color: 'var(--text-secondary)', borderLeft: '3px solid var(--accent-400)' }}>
                    <Sparkles size={12} style={{ display: 'inline', marginRight: 4, color: 'var(--accent-400)' }} />
                    {rankedData.reasoning}
                  </div>
                )}

                {/* Expanded Section */}
                {isExp && (
                  <div className="animate-fade-in" style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>

                    {/* Score Breakdown */}
                    {rankedData?.breakdown && Object.keys(rankedData.breakdown).length > 0 && (
                      <div style={{ marginBottom: 20, padding: 16, background: 'var(--bg-primary)', borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
                        <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
                          <BarChart3 size={14} style={{ display: 'inline', marginRight: 6 }} />Score Breakdown
                        </h4>
                        <div className="grid grid-3 gap-sm">
                          {Object.entries(rankedData.breakdown).map(([key, val]) => (
                            <div key={key} style={{ padding: 10, background: 'var(--bg-secondary)', borderRadius: 8, textAlign: 'center' }}>
                              <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--primary-400)' }}>{val}</div>
                              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{key}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Saved Criteria Display */}
                    {savedCriteria.length > 0 && !isEditing && (
                      <div style={{ marginBottom: 20, padding: 16, background: 'var(--bg-primary)', borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
                        <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
                          <h4 style={{ fontSize: 13, fontWeight: 600 }}>
                            <Shield size={14} style={{ display: 'inline', marginRight: 6 }} />Priority Criteria
                          </h4>
                          <button className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); startEditCriteria(task); }}>Edit</button>
                        </div>
                        <div className="flex flex-col gap-sm">
                          {savedCriteria.map((c, i) => (
                            <div key={i} className="flex items-center justify-between" style={{ padding: '8px 12px', background: 'var(--bg-secondary)', borderRadius: 8 }}>
                              <span style={{ fontSize: 13, fontWeight: 500 }}>{c.name}</span>
                              <div className="flex items-center gap-sm">
                                <div className="progress-bar" style={{ width: 80, height: 6 }}>
                                  <div className="progress-fill" style={{ width: `${(c.weight / 10) * 100}%` }} />
                                </div>
                                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--primary-400)', minWidth: 30, textAlign: 'right' }}>{c.weight}/10</span>
                              </div>
                            </div>
                          ))}
                        </div>
                        {savedFormula?.explanation && (
                          <div style={{ marginTop: 12, padding: 10, background: 'var(--bg-secondary)', borderRadius: 8, fontSize: 12, color: 'var(--text-secondary)' }}>
                            <Sparkles size={12} style={{ display: 'inline', marginRight: 4, color: 'var(--accent-400)' }} />
                            <strong>AI Formula:</strong> {savedFormula.explanation}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Criteria Editor */}
                    {isEditing ? (
                      <div style={{ marginBottom: 20, padding: 16, background: 'var(--bg-primary)', borderRadius: 12, border: '2px solid var(--primary-400)' }}>
                        <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
                          <Zap size={14} style={{ display: 'inline', marginRight: 6, color: 'var(--primary-400)' }} />
                          Define Priority Criteria for "{task.title}"
                        </h4>
                        <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 16 }}>
                          Add conditions that determine task priority. Higher weight = more importance in ranking.
                        </p>

                        <div className="flex flex-col gap-sm" style={{ marginBottom: 16 }}>
                          {criteria.map((c, i) => (
                            <div key={i} className="flex items-center gap-sm animate-fade-in">
                              <input
                                className="input-field"
                                value={c.name}
                                onChange={e => updateCondition(i, 'name', e.target.value)}
                                placeholder="e.g., Urgency Level, Population Density, Resource Scarcity..."
                                style={{ flex: 1 }}
                                onClick={e => e.stopPropagation()}
                              />
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ fontSize: 11, color: 'var(--text-tertiary)', whiteSpace: 'nowrap' }}>Weight:</span>
                                <input
                                  className="input-field"
                                  type="number"
                                  min={1}
                                  max={10}
                                  value={c.weight}
                                  onChange={e => updateCondition(i, 'weight', e.target.value)}
                                  style={{ width: 70, padding: '6px 8px', textAlign: 'center' }}
                                  onClick={e => e.stopPropagation()}
                                />
                              </div>
                              {criteria.length > 1 && (
                                <button
                                  className="btn btn-ghost btn-icon"
                                  onClick={(e) => { e.stopPropagation(); removeCondition(i); }}
                                  style={{ color: 'var(--error-400)' }}
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center gap-sm">
                          <button className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); addCondition(); }}>
                            <Plus size={14} /> Add Condition
                          </button>
                          <div style={{ flex: 1 }} />
                          <button className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); setEditingTask(null); }}>Cancel</button>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={(e) => { e.stopPropagation(); handleSaveCriteria(task.id); }}
                            disabled={aiLoading}
                          >
                            <Sparkles size={14} /> {aiLoading ? 'Generating...' : 'Save & Generate Formula'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* Set Criteria Button */
                      !savedCriteria.length && (
                        <button
                          className="btn btn-secondary"
                          style={{ width: '100%', marginBottom: 16 }}
                          onClick={(e) => { e.stopPropagation(); startEditCriteria(task); }}
                        >
                          <Plus size={16} /> Set Priority Criteria for This Task
                        </button>
                      )
                    )}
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
