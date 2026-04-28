import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Mail, Lock, ArrowRight, ArrowLeft, Building2, Heart } from 'lucide-react';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const role = params.get('role') || 'volunteer';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ email: '', password: '', name: '', phone: '', skills: '', description: '', purpose: '' });

  const RoleIcon = role === 'ngo' ? Building2 : Heart;
  const roleLabel = role === 'ngo' ? 'NGO / Organization' : 'Volunteer';
  const roleColor = role === 'ngo' ? '#818cf8' : '#4ade80';

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await register(form.email, form.password, role, {
        name: form.name || form.email.split('@')[0],
        phone: form.phone,
        skills: form.skills ? form.skills.split(',').map(s => s.trim()).filter(Boolean) : [],
        description: form.description,
        purpose: form.purpose,
      });
      navigate(role === 'ngo' ? '/ngo/dashboard' : '/volunteer/dashboard');
    } catch (err) {
      setError(err.message?.replace('Firebase: ', '') || 'Registration failed.');
    } finally { setLoading(false); }
  };

  const set = (key) => (e) => setForm(p => ({ ...p, [key]: e.target.value }));

  return (
    <div className="auth-page">
      <div className="auth-sidebar">
        <div className="auth-sidebar-content animate-fade-in">
          <RoleIcon size={48} style={{ color: roleColor, marginBottom: 24 }} />
          <h1 className="text-gradient">Join ImpactBridge</h1>
          <p>{role === 'ngo' ? 'Register your organization and start making a difference.' : 'Create your volunteer account and start helping communities.'}</p>
        </div>
      </div>
      <div className="auth-form-section">
        <form className="auth-form animate-fade-in-up" onSubmit={handleRegister} style={{ maxWidth: 440 }}>
          <Link to={`/auth/signin?role=${role}`} className="btn btn-ghost" style={{ alignSelf: 'flex-start', padding: '4px 0' }}><ArrowLeft size={16} /> Back to Sign In</Link>
          <h2>Create {roleLabel} Account</h2>
          <p className="auth-subtitle">Fill in your details to get started.</p>
          {error && <div className="toast toast-error" style={{ animation: 'none', minWidth: 'auto' }}>{error}</div>}
          <div className="input-group">
            <label className="input-label">{role === 'ngo' ? 'Organization Name' : 'Full Name'}</label>
            <input className="input-field" value={form.name} onChange={set('name')} placeholder={role === 'ngo' ? 'NGO Foundation' : 'John Doe'} required />
          </div>
          <div className="input-group">
            <label className="input-label"><Mail size={14} style={{ display: 'inline', marginRight: 4 }} />Email ID</label>
            <input className="input-field" type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" required />
          </div>
          <div className="input-group">
            <label className="input-label"><Lock size={14} style={{ display: 'inline', marginRight: 4 }} />Password</label>
            <input className="input-field" type="password" value={form.password} onChange={set('password')} placeholder="••••••••" required minLength={6} />
          </div>
          {role === 'ngo' && (
            <>
              <div className="input-group">
                <label className="input-label">NGO Description</label>
                <textarea className="input-field" value={form.description} onChange={set('description')} placeholder="Brief description of your organization..." rows={3} required />
              </div>
              <div className="input-group">
                <label className="input-label">Purpose</label>
                <input className="input-field" value={form.purpose} onChange={set('purpose')} placeholder="Education, Healthcare, Disaster Relief..." />
              </div>
            </>
          )}
          {role === 'volunteer' && (
            <>
              <div className="input-group">
                <label className="input-label">Phone</label>
                <input className="input-field" value={form.phone} onChange={set('phone')} placeholder="+91 98765 43210" />
              </div>
              <div className="input-group">
                <label className="input-label">Skills (comma-separated)</label>
                <input className="input-field" value={form.skills} onChange={set('skills')} placeholder="First Aid, Teaching, Logistics..." />
              </div>
            </>
          )}
          <button type="submit" className="btn btn-primary btn-lg" disabled={loading} id="register-submit">
            {loading ? <div className="loader-spinner" style={{ width: 20, height: 20, borderWidth: 2 }} /> : <>Register {role === 'ngo' ? 'NGO' : 'Account'} <ArrowRight size={16} /></>}
          </button>
          <div className="auth-links">Already have an account? <Link to={`/auth/signin?role=${role}`}>Sign In</Link></div>
        </form>
      </div>
    </div>
  );
}
