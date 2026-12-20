import { useState, useRef, useEffect } from 'react';
import { Search, Bell, Settings, User, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { BASE } from '../services/dbApi';

interface TopBarProps {
  onMenuToggle: () => void;
}

export default function TopBar({ onMenuToggle }: TopBarProps) {
  const navigate = useNavigate();
  const { state } = useApp();
  const [query, setQuery] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [, setAvatarTrigger] = useState(0); // Triggers re-render when avatar changes
  const searchRef = useRef<HTMLDivElement>(null);
  const unreadCount = state.notifications.filter(n => !n.read).length;

  useEffect(() => {
    const handleAvatarUpdate = () => setAvatarTrigger(prev => prev + 1);
    window.addEventListener('avatar_updated', handleAvatarUpdate);
    return () => window.removeEventListener('avatar_updated', handleAvatarUpdate);
  }, []);

  useEffect(() => {
    setSelectedIndex(-1);
  }, [query]);

  // ── Search filtering ──
  const q = query.trim().toLowerCase();
  const matchedPatients = q
    ? state.patients.filter(p => p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q))
    : [];
  const matchedResults = q
    ? state.results.filter(r =>
        r.patientName.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.type.includes(q)
      )
    : [];
  const displayPatients = matchedPatients.slice(0, 5);
  const displayResults = matchedResults.slice(0, 5);
  const totalItems = displayPatients.length + displayResults.length;
  const hasMatches = displayPatients.length > 0 || displayResults.length > 0;

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const goToPatient = (patientId: string) => {
    setQuery(''); setShowResults(false);
    navigate('/patient-records', { state: { highlight: patientId } });
  };

  const goToResult = (resultId: string) => {
    setQuery(''); setShowResults(false);
    navigate('/reports', { state: { resultId } });
  };

  return (
    <header className="topbar justify-between">
      <div className="flex items-center gap-2">
        {/* Hamburger — visible only on mobile */}
        <button className="mobile-menu-btn" onClick={onMenuToggle} aria-label="Open menu">
          <Menu size={22} />
        </button>
        <div style={{ 
          fontWeight: 700, 
          fontSize: '1.25rem', 
          letterSpacing: '-0.025em',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          minWidth: 0,
          flexShrink: 1
        }}>
          NeuroSense Analytics
        </div>
      </div>

      <div className="flex items-center gap-6">
        {/* Search — hidden on mobile via .topbar-search class */}
        <div className="topbar-search" ref={searchRef} style={{ position: 'relative', width: '350px' }}>
          <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)', zIndex: 1 }} />
          <input
            type="text"
            placeholder="Search patients, results, SNPs…"
            value={query}
            onChange={e => { setQuery(e.target.value); setShowResults(true); }}
            onFocus={() => setShowResults(true)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex(s => (s < totalItems - 1 ? s + 1 : s));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex(s => (s > 0 ? s - 1 : -1));
              } else if (e.key === 'Enter' && selectedIndex >= 0) {
                e.preventDefault();
                if (selectedIndex < displayPatients.length) {
                  goToPatient(displayPatients[selectedIndex].id);
                } else {
                  goToResult(displayResults[selectedIndex - displayPatients.length].id);
                }
              }
            }}
            style={{
              width: '100%', padding: '0.5rem 1rem 0.5rem 2.25rem',
              borderRadius: '6px', border: '1px solid var(--border-color)',
              backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.05)' : '#f8f9fa', 
              color: 'var(--text-primary)',
              fontSize: '0.875rem', outline: 'none',
            }}
          />

          {/* Search Dropdown */}
          {showResults && query.length > 0 && (
            <div style={{
              position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0,
              backgroundColor: state.isDarkMode ? 'rgba(15,23,42,0.95)' : '#fff', 
              backdropFilter: 'blur(10px)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
              zIndex: 100, overflow: 'hidden', maxHeight: '320px', overflowY: 'auto',
              color: 'var(--text-primary)'
            }}>
              {!hasMatches && (
                <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>
                  No results for "{query}"
                </div>
              )}

              {displayPatients.length > 0 && (
                <>
                  <div style={{ padding: '0.5rem 1rem', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', backgroundColor: state.isDarkMode ? '#0f172a' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa', borderBottom: '1px solid var(--border-color)' }}>
                    Patients
                  </div>
                  {displayPatients.map((p, i) => (
                    <button key={p.id} onClick={() => goToPatient(p.id)} style={{
                      display: 'flex', width: '100%', padding: '0.75rem 1rem',
                      background: selectedIndex === i ? (state.isDarkMode ? '#1e293b' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa') : 'none', border: 'none', cursor: 'pointer', textAlign: 'left',
                      alignItems: 'center', gap: '0.75rem', borderBottom: '1px solid var(--border-color)',
                      color: 'var(--text-primary)'
                    }}
                      onMouseOver={e => { setSelectedIndex(i); (e.currentTarget.style.backgroundColor = state.isDarkMode ? '#1e293b' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa'); }}
                      onMouseOut={e => (e.currentTarget.style.backgroundColor = selectedIndex === i ? (state.isDarkMode ? '#1e293b' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa') : 'transparent')}
                    >
                      <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: state.isDarkMode ? 'rgba(59,130,246,0.2)' : '#dbeafe', color: state.isDarkMode ? '#60a5fa' : '#1e40af', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700 }}>
                        {p.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{p.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{p.id} · {p.age} yrs · {p.gender}</div>
                      </div>
                    </button>
                  ))}
                </>
              )}

              {displayResults.length > 0 && (
                <>
                  <div style={{ padding: '0.5rem 1rem', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', backgroundColor: state.isDarkMode ? '#0f172a' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa', borderBottom: '1px solid var(--border-color)' }}>
                    Analysis Results
                  </div>
                  {displayResults.map((r, i) => {
                    const globalIdx = displayPatients.length + i;
                    return (
                    <button key={r.id} onClick={() => goToResult(r.id)} style={{
                      display: 'flex', width: '100%', padding: '0.75rem 1rem',
                      background: selectedIndex === globalIdx ? (state.isDarkMode ? '#1e293b' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa') : 'none', border: 'none', cursor: 'pointer', textAlign: 'left',
                      alignItems: 'center', gap: '0.75rem', borderBottom: '1px solid var(--border-color)',
                      color: 'var(--text-primary)'
                    }}
                      onMouseOver={e => { setSelectedIndex(globalIdx); (e.currentTarget.style.backgroundColor = state.isDarkMode ? '#1e293b' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa'); }}
                      onMouseOut={e => (e.currentTarget.style.backgroundColor = selectedIndex === globalIdx ? (state.isDarkMode ? '#1e293b' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa') : 'transparent')}
                    >
                      <span style={{ fontSize: '1.2rem' }}>{r.type === 'alzheimers' ? '🧠' : '🧬'}</span>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{r.patientName}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          {r.type === 'alzheimers' ? "Alzheimer's" : 'Genotype'} · {r.id} · {new Date(r.timestamp).toLocaleDateString()}
                        </div>
                      </div>
                    </button>
                    );
                  })}
                </>
              )}
            </div>
          )}
        </div>

        {/* Icons */}
        <div className="flex items-center gap-4 text-muted">
          {/* Bell with badge */}
          <div style={{ position: 'relative', cursor: 'pointer' }} onClick={() => navigate('/notifications')}>
            <Bell size={20} style={{ color: '#2563eb' }} />
            {unreadCount > 0 && (
              <span style={{
                position: 'absolute', top: '-6px', right: '-6px',
                backgroundColor: '#ef4444', color: '#fff', borderRadius: '10px',
                padding: '0 5px', fontSize: '0.6rem', fontWeight: 700, minWidth: '16px', textAlign: 'center',
              }}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </div>
          <Settings size={20} style={{ cursor: 'pointer', color: '#2563eb' }} onClick={() => navigate('/settings')} />
          <div onClick={() => navigate('/account')} style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#111827', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', overflow: 'hidden', fontWeight: 700, fontSize: '0.75rem', flexShrink: 0 }}>
            {(() => {
              const doc = state.currentDoctor;
              if (doc?.profile_photo_path) {
                return <img src={`${BASE}/download/media?path=${encodeURIComponent(doc.profile_photo_path)}`} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />;
              }
              const savedAvatar = doc?.id ? localStorage.getItem(`neurosense_avatar_${doc.id}`) : null;
              if (savedAvatar) {
                return <img src={savedAvatar} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />;
              }
              const name = doc?.name || '';
              return name.trim().split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || <User size={16} />;
            })()}
          </div>
        </div>
      </div>
    </header>
  );
}
