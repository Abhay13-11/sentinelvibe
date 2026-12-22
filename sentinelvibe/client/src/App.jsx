import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { AppShell } from './components/AppShell.jsx';
import { LoadingBlock } from './components/ui.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { ProjectsPage } from './pages/ProjectsPage.jsx';
import { ProjectDetailPage } from './pages/ProjectDetailPage.jsx';
import { ScansPage } from './pages/ScansPage.jsx';
import { ScanProgressPage } from './pages/ScanProgressPage.jsx';
import { VulnerabilityInspectorPage } from './pages/VulnerabilityInspectorPage.jsx';
import { ScanReportPage } from './pages/ScanReportPage.jsx';
import { UsagePage } from './pages/UsagePage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingBlock label="Checking session..." />;
  if (!user) return <Navigate to="/login" replace />;
  return <AppShell>{children}</AppShell>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/projects" element={<ProtectedRoute><ProjectsPage /></ProtectedRoute>} />
          <Route path="/projects/:id" element={<ProtectedRoute><ProjectDetailPage /></ProtectedRoute>} />
          <Route path="/scans" element={<ProtectedRoute><ScansPage /></ProtectedRoute>} />
          <Route path="/scans/:id" element={<ProtectedRoute><ScanProgressPage /></ProtectedRoute>} />
          <Route path="/scans/:id/findings" element={<ProtectedRoute><VulnerabilityInspectorPage /></ProtectedRoute>} />
          <Route path="/scans/:id/report" element={<ProtectedRoute><ScanReportPage /></ProtectedRoute>} />
          <Route path="/usage" element={<ProtectedRoute><UsagePage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
