import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { LogOut, Bell } from 'lucide-react';

export default function Navbar() {
  const { user, userData, logout } = useAuth();

  const initials = userData?.name
    ? userData.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand">
        <img src="/favicon.svg" alt="ImpactBridge" />
        <span className="text-gradient">ImpactBridge</span>
      </Link>
      <div className="navbar-actions">
        {user && (
          <>
            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              {userData?.name || userData?.email}
            </span>
            <div className="navbar-avatar" title={userData?.name}>{initials}</div>
            <button className="btn btn-ghost btn-icon" onClick={logout} title="Sign Out" id="logout-btn">
              <LogOut size={18} />
            </button>
          </>
        )}
      </div>
    </nav>
  );
}
