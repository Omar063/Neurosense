import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, Dna, Activity, FileText, HelpCircle, LogOut, UserPlus, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

const menuItems = [
  { name: 'DASHBOARD',                path: '/dashboard',       icon: LayoutDashboard },
  { name: "ALZHEIMER'S CLASSIFICATION", path: '/classification', icon: Activity },
  { name: 'GENOTYPE PREDICTION',       path: '/snp-prediction', icon: Dna },
  { name: 'PATIENT HISTORY',           path: '/patient-records', icon: Users },
  { name: 'RESULTS',                   path: '/reports',         icon: FileText },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const navigate = useNavigate();
  const { openAddPatient, state, logout } = useApp();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className={`sidebar${isOpen ? ' sidebar-mobile-open' : ''}`}>
      {/* Logo row — with mobile close button */}
      <div className="p-6" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div className="flex items-center gap-4 mb-2">
          <div style={{ width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.2)' : '#111827', borderRadius: '4px', color: state.isDarkMode ? '#60a5fa' : '#fff', fontWeight: 'bold' }}>+</div>
          <div>
            <h1 style={{ fontSize: '1rem', margin: 0, fontWeight: 700 }}>CLINICAL PORTAL</h1>
            <p className="text-small text-muted" style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Alzheimer's Unit
            </p>
          </div>
        </div>
        {/* Close button — only visible when sidebar overlays on mobile */}
        <button
          onClick={onClose}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '4px', display: isOpen ? 'flex' : 'none', alignItems: 'center' }}
          aria-label="Close menu"
        >
          <X size={20} />
        </button>
      </div>

      {/* Add Patient CTA */}
      <div className="px-4 mb-6">
        <button
          onClick={() => { openAddPatient(); onClose(); }}
          className="btn btn-block"
          style={{
            backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#111827',
            color: state.isDarkMode ? '#60a5fa' : 'white',
            border: state.isDarkMode ? '1px solid rgba(59, 130, 246, 0.2)' : 'none',
            padding: '0.75rem', display: 'flex', gap: '0.5rem', justifyContent: 'center', alignItems: 'center',
            fontSize: '0.8rem', fontWeight: 700,
          }}
        >
          <UserPlus size={15} /> Add New Patient
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-col flex-1" style={{ padding: '0 1rem' }}>
        {menuItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            onClick={onClose}
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '1rem',
              padding: '0.75rem 1rem', borderRadius: '4px', textDecoration: 'none',
              color: isActive ? '#2563eb' : 'var(--text-secondary)',
              backgroundColor: isActive ? 'var(--bg-sidebar-active)' : 'transparent',
              fontWeight: isActive ? 700 : 600, fontSize: '0.875rem',
              marginBottom: '0.5rem',
              borderLeft: isActive ? '4px solid #2563eb' : '4px solid transparent',
            })}
          >
            <item.icon size={18} />
            {item.name}
          </NavLink>
        ))}
      </nav>

      <div style={{ height: '1px', backgroundColor: 'var(--border-color)', marginTop: 'auto' }} />

      <div className="p-4" style={{ paddingBottom: '2rem' }}>
        <a href="#" style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.75rem 1rem', textDecoration: 'none', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
          <HelpCircle size={18} /> HELP CENTER
        </a>
        <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.75rem 1rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600, width: '100%', textAlign: 'left' }}>
          <LogOut size={18} /> LOG OUT
        </button>
      </div>
    </aside>
  );
}
