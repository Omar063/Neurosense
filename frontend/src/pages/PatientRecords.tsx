import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Search, UserPlus, FileText, ChevronDown, ChevronUp, Brain, Dna, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function PatientRecords() {
  const navigate = useNavigate();
  const location = useLocation();
  const { state, openAddPatient, deletePatient, deleteResult, pushNotification } = useApp();
  const [search, setSearch] = useState('');
  const [expandedPatient, setExpandedPatient] = useState<string | null>(null);
  const highlightId = location.state?.highlight as string | undefined;

  const filtered = state.patients.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.id.toLowerCase().includes(search.toLowerCase()) ||
    p.email?.toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = async (e: React.MouseEvent, id: string, name: string) => {
    e.stopPropagation();
    if (window.confirm(`Are you sure you want to delete the patient "${name}"? This action cannot be undone.`)) {
      try {
        await deletePatient(id);
        pushNotification({
          type: 'success',
          title: 'Patient Deleted',
          message: `Patient ${name} has been successfully deleted.`,
        });
      } catch (err: any) {
        alert(err?.response?.data?.detail ?? 'Failed to delete patient. Ensure the backend is running.');
      }
    }
  };
  
  const handleDeleteResult = async (e: React.MouseEvent, id: string, type: string) => {
    e.stopPropagation();
    const typeLabel = type === 'alzheimers' ? "Alzheimer's Classification" : "Genotype Prediction";
    if (window.confirm(`Are you sure you want to delete this ${typeLabel} report? This action cannot be undone.`)) {
      try {
        await deleteResult(id);
        pushNotification({
          type: 'success',
          title: 'Report Deleted',
          message: 'The analysis report has been removed.',
        });
      } catch (err: any) {
        alert(err?.response?.data?.detail ?? 'Failed to delete report.');
      }
    }
  };

  return (
    <div style={{ width: '100%' }}>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem', fontWeight: 700 }}>Patient Records</h1>
          <p className="text-muted">{state.patients.length} registered patient{state.patients.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={openAddPatient} className="btn btn-primary" style={{ backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#111827', color: state.isDarkMode ? '#60a5fa' : '#fff', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <UserPlus size={16} /> Add Patient
        </button>
      </div>

      {/* Search */}
      <div className="card mb-6">
        <div className="card-body" style={{ padding: '1rem 1.5rem' }}>
          <div style={{ position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
            <input type="text" className="input-field" placeholder="Search by name, ID or email…"
              value={search} onChange={e => setSearch(e.target.value)}
              style={{ paddingLeft: '2.25rem' }} />
          </div>
        </div>
      </div>

      {state.patients.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '45vh', color: 'var(--text-tertiary)', textAlign: 'center' }}>
          <UserPlus size={60} style={{ opacity: 0.2, marginBottom: '1.5rem' }} />
          <h2 style={{ fontWeight: 700, marginBottom: '0.5rem' }}>No Patients Registered</h2>
          <p style={{ marginBottom: '1.5rem', maxWidth: '340px', lineHeight: 1.6 }}>
            Add your first patient to start running Alzheimer's classification or genotype predictions linked to their record.
          </p>
          <button onClick={openAddPatient} className="btn btn-primary" style={{ backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#111827', color: state.isDarkMode ? '#60a5fa' : '#fff' }}>
            + Register First Patient
          </button>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          {/* Table header */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.7fr 0.5fr 0.6fr 1fr 0.5fr 120px', padding: '0.75rem 1.5rem', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa', borderBottom: '1px solid var(--border-color)', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            <div>Patient</div><div>ID</div><div>Age</div><div>Gender</div><div>Email</div><div>Analyses</div><div></div>
          </div>

          {filtered.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-tertiary)' }}>No patients match "{search}"</div>
          ) : (
            filtered.map((p, i) => {
              const patientResults = state.results.filter(r => r.patientId === p.id);
              const isHighlighted = p.id === highlightId;
              const isExpanded = expandedPatient === p.id;
              
              return (
                <div key={p.id} style={{ display: 'flex', flexDirection: 'column' }}>
                  <div style={{
                    display: 'grid', gridTemplateColumns: '1fr 0.7fr 0.5fr 0.6fr 1fr 0.5fr 120px',
                    padding: '1rem 1.5rem', borderBottom: (i < filtered.length - 1 || isExpanded) ? '1px solid var(--border-color)' : 'none',
                    backgroundColor: isHighlighted ? state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#eff6ff' : isExpanded ? state.isDarkMode ? 'rgba(255,255,255,0.03)' : '#f9fafb' : 'transparent',
                    alignItems: 'center', transition: 'background-color 0.2s',
                    cursor: 'pointer'
                  }}
                    onClick={() => setExpandedPatient(isExpanded ? null : p.id)}
                    onMouseOver={e => { if (!isHighlighted && !isExpanded) (e.currentTarget as HTMLElement).style.backgroundColor = state.isDarkMode ? 'rgba(255,255,255,0.03)' : '#f9fafb'; }}
                    onMouseOut={e => { if (!isHighlighted && !isExpanded) (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'; }}
                  >
                    <div className="flex items-center gap-3">
                      <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.2)' : '#dbeafe', color: state.isDarkMode ? '#60a5fa' : '#1e40af', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.75rem', flexShrink: 0 }}>
                        {p.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{p.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>DOB: {p.dob}</div>
                      </div>
                    </div>
                    <div style={{ fontSize: '0.8rem', fontFamily: 'monospace', color: 'var(--accent-blue)', fontWeight: 600 }}>{p.id}</div>
                    <div style={{ fontSize: '0.875rem' }}>{p.age}</div>
                    <div style={{ fontSize: '0.875rem' }}>{p.gender}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{p.email || '—'}</div>
                    <div>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.05)' : '#f1f5f9', padding: '2px 8px', borderRadius: '10px', color: 'var(--text-secondary)' }}>
                        {patientResults.length}
                      </span>
                    </div>
                    <div className="flex gap-3 justify-end items-center">
                      <button onClick={(e) => { e.stopPropagation(); navigate('/classification', {}); }} title="Run Classification"
                        style={{ padding: '4px 8px', fontSize: '0.7rem', border: '1px solid var(--border-color)', borderRadius: '4px', cursor: 'pointer', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#fff' }}>
                        <Brain size={14} />
                      </button>
                      <button onClick={(e) => handleDelete(e, p.id, p.name)} title="Delete Patient"
                        style={{ padding: '4px 8px', fontSize: '0.7rem', border: '1px solid var(--border-color)', borderRadius: '4px', cursor: 'pointer', backgroundColor: state.isDarkMode ? 'rgba(239, 68, 68, 0.1)' : '#fef2f2', color: state.isDarkMode ? '#f87171' : '#dc2626' }}>
                        <Trash2 size={14} />
                      </button>
                      {patientResults.length > 0 ? (
                        isExpanded ? <ChevronUp size={16} style={{ color: 'var(--text-tertiary)' }} /> : <ChevronDown size={16} style={{ color: 'var(--text-tertiary)' }} />
                      ) : (
                        <div style={{ width: '16px' }} />
                      )}
                    </div>
                  </div>
                  
                  {/* Expanded Section */}
                  {isExpanded && patientResults.length > 0 && (
                    <div style={{ padding: '1.5rem 2rem 1.5rem 4rem', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#fcfcfc', borderBottom: i < filtered.length - 1 ? '1px solid var(--border-color)' : 'none' }}>
                      <div className="input-label mb-3">ANALYSIS HISTORY</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {patientResults.map(r => (
                          <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1.25rem', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#fff', border: '1px solid var(--border-color)', borderRadius: '6px', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                              <span style={{ display: 'flex', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa', padding: '0.4rem', borderRadius: '50%' }}>{r.type === 'alzheimers' ? <Brain size={18} /> : <Dna size={18} />}</span>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{r.type === 'alzheimers' ? "Alzheimer's Classification" : "Genotype Prediction"}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{new Date(r.timestamp).toLocaleString()} · Ref: <span style={{fontFamily: 'monospace'}}>{r.id}</span></div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button className="btn btn-secondary flex items-center gap-2" onClick={() => navigate('/reports', { state: { resultId: r.id } })} style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}>
                                <FileText size={12} /> View Report
                              </button>
                              <button 
                                onClick={(e) => handleDeleteResult(e, r.id, r.type)}
                                title="Delete Report"
                                style={{ 
                                  padding: '0.35rem 0.5rem', 
                                  fontSize: '0.75rem', 
                                  border: '1px solid var(--border-color)', 
                                  borderRadius: '6px', 
                                  cursor: 'pointer', 
                                  backgroundColor: state.isDarkMode ? 'rgba(239, 68, 68, 0.1)' : '#fef2f2', 
                                  color: state.isDarkMode ? '#f87171' : '#dc2626',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
