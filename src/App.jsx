import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import DashboardLayout from './components/layout/DashboardLayout';

import LandingPage from './pages/LandingPage';
import SignInPage from './pages/auth/SignInPage';
import RegisterPage from './pages/auth/RegisterPage';

import NGODashboard from './pages/ngo/NGODashboard';
import TaskManagement from './pages/ngo/TaskManagement';
import ResourceManager from './pages/ngo/ResourceManager';
import PriorityQueue from './pages/ngo/PriorityQueue';

import VolunteerDashboard from './pages/volunteer/VolunteerDashboard';
import DataCollection from './pages/volunteer/DataCollection';
import CalendarView from './pages/volunteer/CalendarView';
import WorkSection from './pages/volunteer/WorkSection';

import PublicPortal from './pages/public/PublicPortal';

function ProtectedRoute({ children, requiredRole }) {
  const { user, userData, loading } = useAuth();
  if (loading) return <div className="loader" style={{ minHeight: '100vh' }}><div className="loader-spinner" /></div>;
  if (!user) return <Navigate to="/" replace />;
  if (requiredRole && userData?.role !== requiredRole) {
    const path = userData?.role === 'ngo' ? '/ngo/dashboard' : '/volunteer/dashboard';
    return <Navigate to={path} replace />;
  }
  return children;
}

function DashboardRoute({ children, requiredRole }) {
  return (
    <ProtectedRoute requiredRole={requiredRole}>
      <DashboardLayout>{children}</DashboardLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  const { user, userData, loading } = useAuth();

  if (loading) return <div className="loader" style={{ minHeight: '100vh' }}><div className="loader-spinner" /></div>;

  return (
    <BrowserRouter>
      <Routes>
        {/* Landing */}
        <Route path="/" element={
          user ? (
            <Navigate to={userData?.role === 'ngo' ? '/ngo/dashboard' : userData?.role === 'volunteer' ? '/volunteer/dashboard' : '/public'} replace />
          ) : <LandingPage />
        } />

        {/* Auth */}
        <Route path="/auth/signin" element={user ? <Navigate to={userData?.role === 'ngo' ? '/ngo/dashboard' : '/volunteer/dashboard'} replace /> : <SignInPage />} />
        <Route path="/auth/register" element={user ? <Navigate to={userData?.role === 'ngo' ? '/ngo/dashboard' : '/volunteer/dashboard'} replace /> : <RegisterPage />} />

        {/* NGO Routes */}
        <Route path="/ngo/dashboard" element={<DashboardRoute requiredRole="ngo"><NGODashboard /></DashboardRoute>} />
        <Route path="/ngo/tasks" element={<DashboardRoute requiredRole="ngo"><TaskManagement /></DashboardRoute>} />
        <Route path="/ngo/resources" element={<DashboardRoute requiredRole="ngo"><ResourceManager /></DashboardRoute>} />
        <Route path="/ngo/priority" element={<DashboardRoute requiredRole="ngo"><PriorityQueue /></DashboardRoute>} />

        {/* Volunteer Routes */}
        <Route path="/volunteer/dashboard" element={<DashboardRoute requiredRole="volunteer"><VolunteerDashboard /></DashboardRoute>} />
        <Route path="/volunteer/data-collection" element={<DashboardRoute requiredRole="volunteer"><DataCollection /></DashboardRoute>} />
        <Route path="/volunteer/calendar" element={<DashboardRoute requiredRole="volunteer"><CalendarView /></DashboardRoute>} />
        <Route path="/volunteer/work" element={<DashboardRoute requiredRole="volunteer"><WorkSection /></DashboardRoute>} />

        {/* Public */}
        <Route path="/public" element={<PublicPortal />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
