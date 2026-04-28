import { createContext, useContext, useState, useEffect } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebase';

const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        try {
          const docRef = doc(db, 'users', firebaseUser.uid);
          const snap = await getDoc(docRef);
          if (snap.exists()) {
            setUserData({ id: snap.id, ...snap.data() });
          }
        } catch (err) {
          console.error('Error fetching user data:', err);
        }
      } else {
        setUser(null);
        setUserData(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  async function register(email, password, role, profileData) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: profileData.name });

    const userDoc = {
      uid: cred.user.uid,
      email,
      role,
      name: profileData.name,
      phone: profileData.phone || '',
      location: profileData.location || '',
      skills: profileData.skills || [],
      description: profileData.description || '',
      purpose: profileData.purpose || '',
      createdAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'users', cred.user.uid), userDoc);
    setUserData({ id: cred.user.uid, ...userDoc });
    return cred.user;
  }

  async function login(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const docRef = doc(db, 'users', cred.user.uid);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      setUserData({ id: snap.id, ...snap.data() });
    }
    return cred.user;
  }

  async function logout() {
    await signOut(auth);
    setUser(null);
    setUserData(null);
  }

  async function resetPassword(email) {
    await sendPasswordResetEmail(auth, email);
  }

  async function updateUserData(data) {
    if (!user) return;
    const docRef = doc(db, 'users', user.uid);
    await setDoc(docRef, data, { merge: true });
    setUserData((prev) => ({ ...prev, ...data }));
  }

  const value = {
    user,
    userData,
    loading,
    register,
    login,
    logout,
    resetPassword,
    updateUserData,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
