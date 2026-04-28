import { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';

/**
 * Real-time Firestore collection listener with query constraints.
 * constraints: [{ type: 'where', field, op, value }, { type: 'orderBy', field, direction }]
 */
export function useCollection(collectionName, constraints = []) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const ref = collection(db, collectionName);
    const queryConstraints = constraints
      .map((c) => {
        if (c.type === 'where') return where(c.field, c.op, c.value);
        if (c.type === 'orderBy') return orderBy(c.field, c.direction || 'asc');
        return null;
      })
      .filter(Boolean);

    const q = query(ref, ...queryConstraints);

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setData(docs);
        setLoading(false);
      },
      (err) => {
        console.error(`Firestore error [${collectionName}]:`, err);
        setError(err);
        setLoading(false);
      }
    );

    return unsub;
  }, [collectionName, JSON.stringify(constraints)]);

  return { data, loading, error };
}

/**
 * Single document listener.
 */
export function useDocument(collectionName, docId) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!docId) {
      setLoading(false);
      return;
    }

    const docRef = doc(db, collectionName, docId);
    const unsub = onSnapshot(docRef, (snap) => {
      if (snap.exists()) {
        setData({ id: snap.id, ...snap.data() });
      } else {
        setData(null);
      }
      setLoading(false);
    });

    return unsub;
  }, [collectionName, docId]);

  return { data, loading };
}

/**
 * Firestore CRUD helpers.
 */
export async function addDocument(collectionName, data) {
  const ref = collection(db, collectionName);
  const docRef = await addDoc(ref, { ...data, createdAt: serverTimestamp() });
  return docRef.id;
}

export async function updateDocument(collectionName, docId, data) {
  const docRef = doc(db, collectionName, docId);
  await updateDoc(docRef, { ...data, updatedAt: serverTimestamp() });
}

export async function deleteDocument(collectionName, docId) {
  const docRef = doc(db, collectionName, docId);
  await deleteDoc(docRef);
}

export async function getDocument(collectionName, docId) {
  const docRef = doc(db, collectionName, docId);
  const snap = await getDoc(docRef);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function queryDocuments(collectionName, constraints = []) {
  const ref = collection(db, collectionName);
  const queryConstraints = constraints
    .map((c) => {
      if (c.type === 'where') return where(c.field, c.op, c.value);
      if (c.type === 'orderBy') return orderBy(c.field, c.direction || 'asc');
      return null;
    })
    .filter(Boolean);

  const q = query(ref, ...queryConstraints);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
