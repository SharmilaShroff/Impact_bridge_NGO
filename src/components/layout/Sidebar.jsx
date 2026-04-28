import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  LayoutDashboard, ListTodo, Package, Shield,
  ClipboardList, Calendar, Briefcase,
} from 'lucide-react';

const NGO_LINKS = [
  { to: '/ngo/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/ngo/tasks', icon: ListTodo, label: 'Task Management' },
  { to: '/ngo/resources', icon: Package, label: 'Resource Management' },
  { to: '/ngo/priority', icon: Shield, label: 'Priority Queue' },
];

const VOLUNTEER_LINKS = [
  { to: '/volunteer/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/volunteer/data-collection', icon: ClipboardList, label: 'Data Collection' },
  { to: '/volunteer/calendar', icon: Calendar, label: 'Calendar' },
  { to: '/volunteer/work', icon: Briefcase, label: 'Work' },
];

export default function Sidebar() {
  const { userData } = useAuth();
  const links = userData?.role === 'ngo' ? NGO_LINKS : VOLUNTEER_LINKS;
  const sectionLabel = userData?.role === 'ngo' ? 'NGO Portal' : 'Volunteer Portal';

  return (
    <aside className="sidebar">
      <div className="sidebar-section">{sectionLabel}</div>
      <nav className="sidebar-nav">
        {links.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            id={`nav-${to.split('/').pop()}`}
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
