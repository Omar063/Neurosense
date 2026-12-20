import { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Cpu, Users, Moon, Sun, Dna, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DB } from '../services/dbApi';
import type { DoctorOut } from '../services/dbApi';

// ── Toggle Switch ─────────────────────────────────────────────────────────────
function Toggle({ on, onChange, isDarkMode }: { on: boolean; onChange: () => void; isDarkMode: boolean }) {
  return (
    <div
      onClick={onChange}
      style={{
        width: '48px', height: '26px', borderRadius: '13px', cursor: 'pointer',
        backgroundColor: on ? 'var(--accent-blue)' : '#d1d5db',
        position: 'relative', transition: 'background-color 0.2s', flexShrink: 0,
      }}
    >
      <div style={{
        width: '20px', height: '20px', borderRadius: '50%', 
        backgroundColor: isDarkMode ? '#1e293b' : '#fff',
        position: 'absolute', top: '3px',
        left: on ? '25px' : '3px',
        transition: 'left 0.2s',
        boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
      }} />
    </div>
  );
}

export default function SystemSettings() {
  const { state, refreshFromDB, toggleTheme } = useApp();
  const [doctors, setDoctors] = useState<DoctorOut[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);

  // Load all registered doctors
  useEffect(() => {
    setLoadingDoctors(true);
    DB.auth.listDoctors()
      .then(r => setDoctors(r.data))
      .catch(() => {/* backend not ready */})
      .finally(() => setLoadingDoctors(false));
  }, []);

  const totalAnalyses = state.results.length;
  const alzCount      = state.results.filter(r => r.type === 'alzheimers').length;
  const snpCount      = state.results.filter(r => r.type === 'genotype').length;

  return (
    <div style={{ width: '100%' }}>
      <div>
        <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem', fontWeight: 700 }}>System Settings</h1>
        <p className="text-muted mb-6">Manage your clinical environment, model parameters, and access controls.</p>
      </div>

      <div className="flex gap-6">
        {/* Left Column */}
        <div className="flex-col gap-6" style={{ flex: 2 }}>

          {/* ── Appearance ── */}
          <div className="card mb-6">
            <div className="card-header flex items-center gap-2 font-bold" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
              {state.isDarkMode ? <Moon size={18} color="var(--accent-blue)" /> : <Sun size={18} color="var(--accent-blue)" />} Appearance
            </div>
            <div className="card-body">
              <div className="flex justify-between items-center">
                <div>
                  <div style={{ fontWeight: 600, marginBottom: '0.2rem' }}>Dark Theme</div>
                  <div className="text-small text-muted">Switch the interface to a dark colour scheme. Preference is saved locally.</div>
                </div>
                <Toggle on={state.isDarkMode} onChange={toggleTheme} isDarkMode={state.isDarkMode} />
              </div>
            </div>
          </div>

          {/* ── General Config ── */}
          <div className="card mb-6">
            <div className="card-header flex justify-between items-center" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
              <div className="flex items-center gap-2 font-bold"><SettingsIcon size={18} color="var(--accent-blue)" /> General Configuration</div>
            </div>
            <div className="card-body">
              <div className="flex gap-4 mb-4">
                <div className="input-group flex-1">
                  <label className="input-label">APPLICATION NAME</label>
                  <input type="text" className="input-field" defaultValue="NeuroSense Clinical AI" readOnly
                    style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.03)' : '#f9fafb', cursor: 'default' }} />
                </div>
                <div className="input-group flex-1">
                  <label className="input-label">PRIMARY LANGUAGE</label>
                  <select className="input-field">
                    <option>English (Medical Standard)</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="input-group flex-1">
                  <label className="input-label">TIMEZONE</label>
                  <select className="input-field" style={{ width: '100%' }}>
                    <option>UTC +05:00 Pakistan Standard Time</option>
                    <option>UTC +00:00 UTC</option>
                    <option>UTC -05:00 Eastern Time</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* ── AI Models ── */}
          <div className="card mb-6">
            <div className="card-header flex items-center gap-2 font-bold" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
              <Cpu size={18} color="var(--accent-blue)" /> AI Models &amp; Inference
            </div>
            <div className="card-body flex-col gap-4">
              {[
                { name: "Alzheimer's Multimodal Engine", sub: 'Meta-learner ensemble · CNN + Random Forest', icon: Cpu, count: alzCount, unit: 'analyses run' },
                { name: 'SNP Genotype Classifier',       sub: 'Random Forest · ADNI trained',               icon: Dna, count: snpCount,  unit: 'predictions run' },
              ].map(m => (
                <div key={m.name} style={{ border: '1px solid var(--border-color)', padding: '1rem', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.03)' : '#fafafa' }}>
                  <div className="flex items-center gap-4">
                    <div style={{ width: '40px', height: '40px', backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.2)' : 'var(--accent-blue-light)', color: 'var(--accent-blue)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <m.icon size={20} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700 }}>{m.name}</div>
                      <div className="text-small text-muted">{m.sub}</div>
                    </div>
                  </div>
                  <div className="flex gap-6 items-center">
                    <div style={{ textAlign: 'right' }}>
                      <div className="input-label mb-1">TOTAL RUN</div>
                      <div style={{ fontWeight: 700 }}>{m.count} <span style={{ fontSize: '0.7rem', fontWeight: 400, color: 'var(--text-secondary)' }}>{m.unit}</span></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Authorized Staff ── */}
          <div className="card">
            <div className="card-header flex justify-between items-center" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
              <div className="flex items-center gap-2 font-bold"><Users size={18} color="var(--accent-blue)" /> Registered Clinicians</div>
              <button onClick={() => {
                setLoadingDoctors(true);
                DB.auth.listDoctors().then(r => setDoctors(r.data)).finally(() => setLoadingDoctors(false));
              }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-blue)', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', fontWeight: 700 }}>
                <RefreshCw size={13} style={{ animation: loadingDoctors ? 'spin 1s linear infinite' : 'none' }} /> REFRESH
              </button>
            </div>
            <div className="card-body p-0">
              {doctors.length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>
                  {loadingDoctors ? 'Loading…' : 'No clinicians registered yet.'}
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                      {['CLINICIAN', 'SPECIALIZATION', 'ROLE', 'REGISTERED', 'STATUS'].map(h => (
                        <th key={h} style={{ padding: '0.875rem 1.25rem', fontWeight: 600 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {doctors.map((d, i) => {
                      const initials = d.name.trim().split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
                      const isMe = d.id === state.currentDoctor?.id;
                      return (
                        <tr key={d.id} style={{ borderBottom: i < doctors.length - 1 ? '1px solid var(--border-color)' : 'none', backgroundColor: isMe ? (state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#f0f9ff') : undefined }}>
                          <td style={{ padding: '0.875rem 1.25rem' }}>
                            <div className="flex items-center gap-3">
                              <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.1)' : '#111827', color: state.isDarkMode ? '#60a5fa' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.8rem', flexShrink: 0 }}>{initials}</div>
                              <div>
                                <div style={{ fontWeight: 600 }}>{d.name}{isMe && <span style={{ marginLeft: '0.4rem', fontSize: '0.7rem', backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.2)' : '#dbeafe', color: state.isDarkMode ? '#60a5fa' : '#1e40af', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>YOU</span>}</div>
                                <div className="text-small text-muted">{d.email}</div>
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: '0.875rem 1.25rem', color: 'var(--text-secondary)' }}>{d.specialization}</td>
                          <td style={{ padding: '0.875rem 1.25rem' }}>
                            <span style={{ backgroundColor: d.role === 'admin' ? (state.isDarkMode ? 'rgba(168, 85, 247, 0.2)' : '#f3e8ff') : (state.isDarkMode ? 'rgba(59, 130, 246, 0.2)' : '#dbeafe'), color: d.role === 'admin' ? (state.isDarkMode ? '#c084fc' : '#7e22ce') : (state.isDarkMode ? '#60a5fa' : '#1e40af'), padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, textTransform: 'capitalize' }}>{d.role}</span>
                          </td>
                          <td style={{ padding: '0.875rem 1.25rem', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{new Date(d.created_at).toLocaleDateString()}</td>
                          <td style={{ padding: '0.875rem 1.25rem' }}>
                            <span style={{ color: 'var(--accent-green)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem' }}>
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--accent-green)', display: 'inline-block' }} /> Active
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="flex-col gap-6" style={{ flex: 1 }}>

          {/* ── DB Stats ── */}
          <div className="card mb-6">
            <div className="card-header flex justify-between items-center" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
              <div className="font-bold text-small">STATISTICS</div>
              <button onClick={refreshFromDB} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-blue)', fontSize: '0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <RefreshCw size={12} /> REFRESH
              </button>
            </div>
            <div className="card-body flex-col gap-4">
              {[
                { label: 'Registered Patients',  value: state.patients.length, color: 'var(--accent-blue)' },
                { label: 'Total Analyses',        value: totalAnalyses,          color: 'var(--accent-green)' },
                { label: "Alzheimer's Scans",     value: alzCount,               color: '#8b5cf6' },
                { label: 'Genotype Predictions',  value: snpCount,               color: '#f59e0b' },
              ].map(s => (
                <div key={s.label} className="flex justify-between items-center">
                  <span className="text-small text-muted">{s.label}</span>
                  <span style={{ fontWeight: 700, fontSize: '1.1rem', color: s.color }}>{s.value}</span>
                </div>
              ))}
              {/* Removed DB file info */}
            </div>
          </div>

          {/* Removed Security Health Box */}

        </div>
      </div>

      <style>{`@keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }`}</style>
    </div>
  );
}
