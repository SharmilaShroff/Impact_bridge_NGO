import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Mail, Lock, ArrowRight, ArrowLeft, KeyRound, Building2, Heart } from 'lucide-react';

export default function SignInPage() {
  const { login, resetPassword } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const role = params.get('role') || 'volunteer';
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  const RoleIcon = role === 'ngo' ? Building2 : Heart;
  const roleLabel = role === 'ngo' ? 'NGO / Organization' : 'Volunteer';
  const roleColor = role === 'ngo' ? '#818cf8' : '#4ade80';

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await login(form.email, form.password);
    } catch (err) {
      setError(err.message?.replace('Firebase: ', '') || 'Invalid credentials.');
    } finally { setLoading(false); }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    if (!forgotEmail.trim()) { setError('Enter your email.'); return; }
    setLoading(true); setError('');
    try {
      await resetPassword(forgotEmail);
      setSuccess('Password reset email sent! Check your inbox.');
      setShowForgot(false);
    } catch (err) {
      setError(err.message?.replace('Firebase: ', '') || 'Failed to send reset email.');
    } finally { setLoading(false); }
  };

  if (showForgot) {
    return (
      <div className="auth-page">
        <div className="auth-sidebar">
          <div className="auth-sidebar-content animate-fade-in">
            <KeyRound size={48} style={{ color: roleColor, marginBottom: 24 }} />
            <h1 className="text-gradient">Reset Password</h1>
            <p>Enter your email and we'll send a reset link.</p>
          </div>
        </div>
        <div className="auth-form-section">
          <form className="auth-form animate-fade-in-up" onSubmit={handleForgot}>
            <h2>Reset Password</h2>
            <p className="auth-subtitle">We'll send you a password reset link.</p>
            {error && <div className="toast toast-error" style={{ animation: 'none', minWidth: 'auto' }}>{error}</div>}
            <div className="input-group">
              <label className="input-label"><Mail size={14} style={{ display: 'inline', marginRight: 4 }} />Email</label>
              <input className="input-field" type="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder="you@example.com" required id="forgot-email" />
            </div>
            <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
              {loading ? <div className="loader-spinner" style={{ width: 20, height: 20, borderWidth: 2 }} /> : 'Send Reset Link'}
            </button>
            <div className="auth-links"><a href="#" onClick={(e) => { e.preventDefault(); setShowForgot(false); setError(''); }}>← Back to Sign In</a></div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-sidebar">
        <div className="auth-sidebar-content animate-fade-in">
          <RoleIcon size={48} style={{ color: roleColor, marginBottom: 24 }} />
          <h1 className="text-gradient">{role === 'ngo' ? 'Empower Your Mission' : 'Make an Impact'}</h1>
          <p>{role === 'ngo' ? 'Manage resources, create tasks, and leverage AI-powered priority scoring.' : 'Join tasks, collect data, and help communities in need.'}</p>
        </div>
      </div>
      <div className="auth-form-section">
        <form className="auth-form animate-fade-in-up" onSubmit={handleLogin}>
          <Link to="/" className="btn btn-ghost" style={{ alignSelf: 'flex-start', padding: '4px 0' }}><ArrowLeft size={16} /> Back</Link>
          <h2>Sign In as {roleLabel}</h2>
          <p className="auth-subtitle">Welcome back! Sign in to your account.</p>
          {error && <div className="toast toast-error" style={{ animation: 'none', minWidth: 'auto' }}>{error}</div>}
          {success && <div className="toast toast-success" style={{ animation: 'none', minWidth: 'auto' }}>{success}</div>}
          <div className="input-group">
            <label className="input-label"><Mail size={14} style={{ display: 'inline', marginRight: 4 }} />Email</label>
            <input className="input-field" type="email" value={form.email} onChange={(e) => { setForm(p => ({ ...p, email: e.target.value })); setError(''); }} placeholder="you@example.com" required id="login-email" />
          </div>
          <div className="input-group">
            <label className="input-label"><Lock size={14} style={{ display: 'inline', marginRight: 4 }} />Password</label>
            <input className="input-field" type="password" value={form.password} onChange={(e) => { setForm(p => ({ ...p, password: e.target.value })); setError(''); }} placeholder="••••••••" required minLength={6} id="login-password" />
          </div>
          <button type="submit" className="btn btn-primary btn-lg" disabled={loading} id="login-submit">
            {loading ? <div className="loader-spinner" style={{ width: 20, height: 20, borderWidth: 2 }} /> : <>Sign In <ArrowRight size={16} /></>}
          </button>
          <div className="auth-links">Don't have an account? <Link to={`/auth/register?role=${role}`} id="switch-to-register">Create Account</Link></div>
          <div className="auth-links" style={{ marginTop: 4 }}>
            <a href="#" onClick={(e) => { e.preventDefault(); setShowForgot(true); setError(''); setSuccess(''); }} id="forgot-password-link">
              <KeyRound size={14} style={{ display: 'inline', marginRight: 4 }} />Forgot Password?
            </a>
          </div>
        </form>
      </div>
    </div>
  );
}
