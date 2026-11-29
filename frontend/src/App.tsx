import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { UserRole } from './types';
import { Layout } from './components/Layout';
import { ComplaintListPage } from './components/ComplaintList';
import { PageLoader } from './components/ui/Page';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { NewComplaintPage } from './pages/NewComplaintPage';
import { ComplaintDetailPage } from './pages/ComplaintDetailPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { WorkloadPage } from './pages/WorkloadPage';
import { DivisionsPage } from './pages/DivisionsPage';
import { RoutingPage } from './pages/RoutingPage';
import { UsersPage } from './pages/UsersPage';

const ADMIN = [UserRole.HOD, UserRole.PRINCIPAL];

const ProtectedRoute: React.FC<{ children: React.ReactNode; allowedRoles?: UserRole[] }> = ({ children, allowedRoles }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <Layout>{children}</Layout>;
};

export const AppRoutes: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen">
        <PageLoader />
      </div>
    );
  }

  const guard = (element: React.ReactNode, roles?: UserRole[]) => (
    <ProtectedRoute allowedRoles={roles}>{element}</ProtectedRoute>
  );

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
      <Route path="/dashboard" element={guard(<DashboardPage />)} />

      {/* Student */}
      <Route path="/complaints/new" element={guard(<NewComplaintPage />, [UserRole.STUDENT])} />
      <Route
        path="/complaints"
        element={guard(
          <ComplaintListPage endpoint="my" title="My complaints" description="Everything you have raised, newest first." />,
          [UserRole.STUDENT]
        )}
      />

      {/* Class teacher */}
      <Route
        path="/complaints/assigned"
        element={guard(
          <ComplaintListPage
            key="assigned"
            endpoint="assigned"
            title="Assigned to me"
            description="Complaints you are responsible for resolving."
            showStudent
          />,
          [UserRole.CLASS_TEACHER]
        )}
      />
      <Route
        path="/complaints/division"
        element={guard(
          <ComplaintListPage
            key="division"
            endpoint="division"
            title="My divisions"
            description="Every complaint raised in the divisions you look after."
            showStudent
            showAssignedTeacher
          />,
          [UserRole.CLASS_TEACHER]
        )}
      />

      {/* HOD / Principal */}
      <Route
        path="/complaints/all"
        element={guard(
          <ComplaintListPage
            key="all"
            endpoint="all"
            title="All complaints"
            description="Every complaint across the department."
            showStudent
            showAssignedTeacher
          />,
          ADMIN
        )}
      />
      <Route
        path="/complaints/escalated"
        element={guard(
          <ComplaintListPage
            key="escalated"
            endpoint="escalated"
            title="Escalated"
            description="Complaints that have been escalated and need your attention."
            showStudent
            showAssignedTeacher
          />,
          [UserRole.PRINCIPAL]
        )}
      />

      <Route path="/complaints/:id" element={guard(<ComplaintDetailPage />)} />

      <Route path="/analytics" element={guard(<AnalyticsPage />, ADMIN)} />
      <Route path="/workload" element={guard(<WorkloadPage />, ADMIN)} />
      <Route path="/divisions" element={guard(<DivisionsPage />, ADMIN)} />
      <Route path="/routing" element={guard(<RoutingPage />, ADMIN)} />
      <Route path="/users" element={guard(<UsersPage />, ADMIN)} />

      <Route path="/" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};
