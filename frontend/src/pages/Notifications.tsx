import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, AlertTriangle, Info, CheckCircle, XCircle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppNotification } from '../context/AppContext';

function timeAgo(ts: string): string {
  const diff = (Date.now() - new Date(ts).getTime()) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(ts).toLocaleDateString();
}

export default function Notifications() {
  const navigate = useNavigate();
  const { state, markRead, markAllRead } = useApp();

  const icons: Record<AppNotification['type'], React.ElementType> = {
    success: CheckCircle, error: XCircle, warning: AlertTriangle, info: Info,
  };
  const colors: Record<AppNotification['type'], string> = {
    success: '#22c55e', error: '#ef4444', warning: '#f59e0b', info: '#3b82f6',
  };
  const bgs: Record<AppNotification['type'], string> = {
    success: state.isDarkMode ? 'rgba(34, 197, 94, 0.1)' : '#f0fdf4',
    error: state.isDarkMode ? 'rgba(239, 68, 68, 0.1)' : '#fef2f2',
    warning: state.isDarkMode ? 'rgba(245, 158, 11, 0.1)' : '#fffbeb',
    info: state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#eff6ff',
  };

  const { notifications } = state;
  const unread = notifications.filter(n => !n.read).length;

  return (
    <div style={{ width: '100%' }}>
      <div className="flex justify-between items-end mb-6">
        <div>
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem', fontWeight: 700 }}>Notifications</h1>
          <p className="text-muted">
            {unread > 0 ? `${unread} unread notification${unread > 1 ? 's' : ''}` : 'All caught up!'}
          </p>
        </div>
        {unread > 0 && (
          <button onClick={markAllRead} className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CheckCheck size={16} /> Mark all as read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '50vh', color: 'var(--text-tertiary)', textAlign: 'center' }}>
          <Bell size={60} style={{ opacity: 0.2, marginBottom: '1.5rem' }} />
          <h2 style={{ fontWeight: 700, marginBottom: '0.5rem' }}>No Notifications Yet</h2>
          <p style={{ maxWidth: '340px', lineHeight: 1.6 }}>
            Notifications will appear here when model predictions complete, patients are registered, or errors occur.
          </p>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          {notifications.map((n, i) => {
            const Icon = icons[n.type];
            return (
              <div
                key={n.id}
                onClick={() => {
                  markRead(n.id);
                  if (n.resultId) navigate('/reports', { state: { resultId: n.resultId } });
                  else if (n.patientId) navigate('/patient-records', { state: { highlight: n.patientId } });
                }}
                style={{
                  display: 'flex', gap: '1rem', padding: '1.25rem 1.5rem',
                  borderBottom: i < notifications.length - 1 ? '1px solid var(--border-color)' : 'none',
                  backgroundColor: n.read ? (state.isDarkMode ? 'transparent' : '#fff') : bgs[n.type],
                  cursor: n.resultId || n.patientId ? 'pointer' : 'default',
                  transition: 'background-color 0.15s',
                  alignItems: 'flex-start',
                }}
                onMouseOver={e => { if (n.resultId || n.patientId) (e.currentTarget as HTMLElement).style.filter = 'brightness(0.97)'; }}
                onMouseOut={e => { (e.currentTarget as HTMLElement).style.filter = 'none'; }}
              >
                {/* Icon */}
                <div style={{
                  width: '38px', height: '38px', borderRadius: '50%', flexShrink: 0,
                  backgroundColor: colors[n.type] + '20',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Icon size={18} color={colors[n.type]} />
                </div>

                {/* Content */}
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.2rem' }}>
                    <div style={{ fontWeight: n.read ? 600 : 700, fontSize: '0.9rem' }}>{n.title}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', whiteSpace: 'nowrap' }}>{timeAgo(n.timestamp)}</span>
                      {!n.read && (
                        <button onClick={e => { e.stopPropagation(); markRead(n.id); }}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: '2px' }}>
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{n.message}</div>
                  {(n.resultId || n.patientId) && (
                    <div style={{ marginTop: '0.4rem', fontSize: '0.75rem', color: 'var(--accent-blue)', fontWeight: 600 }}>
                      {n.resultId ? 'View Report →' : 'View Patient →'}
                    </div>
                  )}
                </div>

                {/* Unread dot */}
                {!n.read && (
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: colors[n.type], flexShrink: 0, marginTop: '6px' }} />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
