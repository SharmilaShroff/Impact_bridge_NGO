import { useNavigate } from 'react-router-dom';
import { Building2, Heart, Users, ArrowRight, Sparkles, Shield, BarChart3 } from 'lucide-react';

const ROLES = [
  { id: 'ngo', label: 'NGO', icon: Building2, color: '#818cf8', bg: 'rgba(99,102,241,0.15)', desc: 'Manage resources, create tasks, and coordinate volunteers.' },
  { id: 'volunteer', label: 'Volunteer', icon: Heart, color: '#4ade80', bg: 'rgba(34,197,94,0.15)', desc: 'Join tasks, collect data, and make a real difference.' },
  { id: 'public', label: 'Public User', icon: Users, color: '#22d3ee', bg: 'rgba(6,182,212,0.15)', desc: 'Submit data and help communities without signing up.' },
];

export default function LandingPage() {
  const navigate = useNavigate();

  const handleRole = (roleId) => {
    if (roleId === 'public') {
      navigate('/public');
    } else {
      navigate(`/auth/signin?role=${roleId}`);
    }
  };

  return (
    <div className="landing-page">
      <div className="animate-fade-in-up" style={{ marginBottom: '16px' }}>
        <img src="/favicon.svg" alt="ImpactBridge" style={{ width: 72, height: 72 }} />
      </div>
      <h1 className="landing-title animate-fade-in-up">
        <span className="text-gradient">Impact Bridge</span>
      </h1>
      <p className="landing-subtitle animate-fade-in-up">
        AI-Powered NGO Resource Allocation & Volunteer Management Platform.
        Connecting organizations with volunteers for maximum social impact.
      </p>

      <div style={{ display: 'flex', gap: '24px', marginBottom: '48px', flexWrap: 'wrap', justifyContent: 'center' }} className="animate-fade-in-up">
        {[
          { icon: Sparkles, text: 'AI Priority Scoring', color: '#818cf8' },
          { icon: Shield, text: 'Smart Resource Allocation', color: '#22d3ee' },
          { icon: BarChart3, text: 'Real-time Analytics', color: '#4ade80' },
        ].map(({ icon: Icon, text, color }) => (
          <div key={text} className="flex items-center gap-sm" style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: `${color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon size={18} style={{ color }} />
            </div>
            {text}
          </div>
        ))}
      </div>

      <div className="landing-roles stagger-children">
        {ROLES.map(({ id, label, icon: Icon, color, bg, desc }) => (
          <div key={id} className="role-card" onClick={() => handleRole(id)} id={`role-${id}`}>
            <div className="role-card-icon" style={{ background: bg }}>
              <Icon size={36} style={{ color }} />
            </div>
            <h3>{label}</h3>
            <p>{desc}</p>
            <div style={{ marginTop: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color, fontSize: '14px', fontWeight: 600 }}>
              {id === 'public' ? 'Continue' : 'Sign In'} <ArrowRight size={16} />
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginTop: '48px', fontSize: '12px', color: 'var(--text-tertiary)' }}>
        Powered by AI • Real-time Updates • Smart Allocation
      </div>
    </div>
  );
}
