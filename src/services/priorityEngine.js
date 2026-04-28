import {
  collection,
  doc,
  query,
  where,
  orderBy,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { generatePriorityScores, generatePriorityFormula } from './aiService';

/**
 * Priority Engine - AI-powered priority scoring.
 * Ranks tasks/beneficiaries based on NGO-defined criteria.
 */

/**
 * Generate a priority formula from custom conditions using AI.
 */
export async function generateFormula(conditions) {
  if (!conditions || conditions.length === 0) {
    throw new Error('At least one condition is required');
  }
  return generatePriorityFormula(conditions);
}

/**
 * Calculate local priority score using built-in factors + custom conditions.
 */
export function calculateLocalScore(data, criteria) {
  let totalScore = 0;
  let totalWeight = 0;

  // Built-in Factor 1: Urgency (weight: 3)
  const urgencyWeight = 3;
  const urgencyScore = Math.min(100, Math.max(0, Number(data.priorityScore) || 50));
  totalScore += urgencyScore * urgencyWeight;
  totalWeight += urgencyWeight;

  // Built-in Factor 2: Age (weight: 2)
  const ageWeight = 2;
  let ageScore = 30;
  if (data.createdAt) {
    const created = data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt);
    const daysSinceCreation = (Date.now() - created.getTime()) / (1000 * 60 * 60 * 24);
    ageScore = Math.min(90, 10 + (daysSinceCreation / 30) * 80);
  }
  totalScore += ageScore * ageWeight;
  totalWeight += ageWeight;

  // Custom Conditions from NGO criteria
  if (criteria?.conditions && criteria.conditions.length > 0) {
    for (const condition of criteria.conditions) {
      const w = condition.weight || 1;
      totalWeight += w;

      const key = condition.name.toLowerCase().replace(/\s+/g, '_');
      const value = data[key] ?? data[condition.name] ?? null;

      let partialScore = 50;
      if (value !== null && value !== undefined) {
        if (typeof value === 'number') {
          partialScore = Math.min(100, Math.max(0, value));
        } else if (typeof value === 'boolean') {
          partialScore = value ? 80 : 20;
        } else if (typeof value === 'string') {
          const lv = value.toLowerCase();
          if (['critical', 'urgent', 'high', 'severe'].includes(lv)) partialScore = 90;
          else if (['medium', 'moderate', 'normal'].includes(lv)) partialScore = 50;
          else if (['low', 'minor', 'none'].includes(lv)) partialScore = 20;
        }
      }
      totalScore += partialScore * w;
    }
  }

  return totalWeight > 0 ? Math.round(totalScore / totalWeight) : 50;
}

/**
 * Recalculate all task scores for an NGO.
 */
export async function recalculateScores(ngoId, criteria) {
  const taskRef = collection(db, 'tasks');
  const q = query(taskRef, where('ngoId', '==', ngoId));
  const snap = await getDocs(q);

  if (snap.empty) return [];

  const tasks = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  let scores;
  try {
    scores = await generatePriorityScores(criteria, tasks);
  } catch (err) {
    console.warn('AI scoring failed, using local calculation:', err);
    scores = tasks.map((t) => ({
      id: t.id,
      score: calculateLocalScore(t, criteria),
      breakdown: { urgency: Math.min(100, Math.max(0, Number(t.priorityScore) || 50)) },
      reasoning: 'Calculated using weighted formula (urgency + age + custom conditions)',
    }));
  }

  const batch = writeBatch(db);
  for (const score of scores) {
    const docRef = doc(db, 'tasks', score.id);
    batch.update(docRef, {
      priorityScore: score.score,
      scoreBreakdown: score.breakdown || {},
      scoreReasoning: score.reasoning || '',
    });
  }
  await batch.commit();

  return scores.sort((a, b) => b.score - a.score);
}

/**
 * Rank beneficiary submissions for a specific task.
 */
export async function rankBeneficiaries(taskId, criteria) {
  const subRef = collection(db, 'formSubmissions');
  const q = query(subRef, where('taskId', '==', taskId));
  const snap = await getDocs(q);

  if (snap.empty) return [];

  const submissions = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  let scores;
  try {
    scores = await generatePriorityScores(criteria, submissions);
  } catch (err) {
    console.warn('AI scoring failed, using local calculation:', err);
    scores = submissions.map((s) => ({
      id: s.id,
      score: calculateLocalScore(s.data || s, criteria),
      breakdown: {},
      reasoning: 'Local fallback scoring',
    }));
  }

  // Update scores in Firestore
  const batch = writeBatch(db);
  for (const score of scores) {
    const docRef = doc(db, 'formSubmissions', score.id);
    batch.update(docRef, { priorityScore: score.score });
  }
  await batch.commit();

  return scores.sort((a, b) => b.score - a.score);
}

/**
 * Get priority-ranked task list for an NGO.
 */
export async function getPriorityRanking(ngoId) {
  const q = query(
    collection(db, 'tasks'),
    where('ngoId', '==', ngoId),
    orderBy('priorityScore', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
