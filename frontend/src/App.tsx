import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Classification from './pages/Classification';
import GenotypePrediction from './pages/GenotypePrediction';
import Results from './pages/Results';
import AccountSettings from './pages/AccountSettings';
import SystemSettings from './pages/SystemSettings';
import Notifications from './pages/Notifications';
import PatientRecords from './pages/PatientRecords';
import OAuthCallback from './pages/OAuthCallback';
import Layout from './components/Layout';
import './index.css';

export default function App() {
  return (
    <AppProvider>
      <Router>
        <LoadingBar />
        <GlobalTaskBar />
        <AppRoutes />
      </Router>
    </AppProvider>
  );
}

// ── Global background-task status pill — persists across navigation ───────────
function GlobalTaskBar() {
  const { state, clearBgTask } = useApp();
  const activeTasks = state.bgTasks.filter(t => t.status === 'loading');
  if (activeTasks.length === 0) return null;

  return (
    <div style={{
      position: 'fixed', bottom: '1.25rem', right: '1.25rem',
      zIndex: 9999, display: 'flex', flexDirection: 'column', gap: '0.5rem',
      pointerEvents: 'none',
    }}>
      {activeTasks.map(task => (
        <div key={task.id} style={{
          display: 'flex', alignItems: 'center', gap: '0.75rem',
          backgroundColor: '#1e293b', border: '1px solid #334155',
          borderRadius: '10px', padding: '0.65rem 1rem',
          boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
          color: '#f1f5f9', fontSize: '0.82rem', fontWeight: 600,
          pointerEvents: 'auto', minWidth: '240px',
          animation: 'slideInRight 0.3s ease',
        }}>
          {/* Spinner */}
          <span style={{
            width: '16px', height: '16px', borderRadius: '50%',
            border: '2px solid #334155', borderTopColor: '#3b82f6',
            display: 'inline-block', flexShrink: 0,
            animation: 'spin 0.8s linear infinite',
          }} />
          <span style={{ flex: 1 }}>{task.label}</span>
          <button
            onClick={() => clearBgTask(task.id)}
            style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '1rem', lineHeight: 1, padding: '0 0 0 0.25rem' }}
            title="Dismiss (task continues in background)"
          >✕</button>
        </div>
      ))}
      <style>{`
        @keyframes slideInRight { from { opacity:0; transform:translateX(20px); } to { opacity:1; transform:translateX(0); } }
        @keyframes spin { to { transform:rotate(360deg); } }
      `}</style>
    </div>
  );
}

function LoadingBar() {
  const location = useLocation();
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(true);
    setWidth(20);
    
    const t1 = setTimeout(() => setWidth(60), 100);
    const t2 = setTimeout(() => setWidth(85), 300);
    
    // Complete the bar
    const t3 = setTimeout(() => {
      setWidth(100);
      setTimeout(() => {
        setVisible(false);
        setWidth(0);
      }, 200);
    }, 500);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [location.pathname]);

  if (!visible) return null;

  return <div id="nprogress-bar" style={{ width: `${width}%` }} />;
}

function AppRoutes() {
  const { state } = useApp();
  const isLoggedIn = !!state.currentDoctor;

  return (
    <Routes>
      <Route path="/login" element={isLoggedIn ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/oauth-callback" element={<OAuthCallback />} />
      
      {/* Protected Routes */}
      <Route path="/" element={isLoggedIn ? <Layout /> : <Navigate to="/login" replace />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="classification" element={<Classification />} />
        <Route path="snp-prediction" element={<GenotypePrediction />} />
        <Route path="reports" element={<Results />} />
        <Route path="account" element={<AccountSettings />} />
        <Route path="settings" element={<SystemSettings />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="patient-records" element={<PatientRecords />} />
        <Route path="trials" element={<div style={{padding:'2rem'}}><h1>Clinical Trials — coming soon</h1></div>} />
      </Route>

      {/* Catch-all redirect to login or dashboard */}
      <Route path="*" element={<Navigate to={isLoggedIn ? "/dashboard" : "/login"} replace />} />
    </Routes>
  );
}
