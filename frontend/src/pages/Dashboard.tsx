import { useNavigate } from 'react-router-dom';
import { Users, Cpu, FileCheck, Brain, Dna } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function Dashboard() {
  const navigate = useNavigate();
  const { state } = useApp();

  const alzResults  = state.results.filter(r => r.type === 'alzheimers');
  const snpResults  = state.results.filter(r => r.type === 'genotype');
  const positives   = alzResults.filter(r => r.alzResult?.final_label === 1);
  const unreadCount = state.notifications.filter(n => !n.read).length;

  // Calculate analyses per day for the last 7 days
  const last7Days = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return {
      date: d,
      label: d.toLocaleDateString('en', { weekday: 'short' }),
      count: 0
    };
  });

  state.results.forEach(r => {
    const d = new Date(r.timestamp);
    const dayMatch = last7Days.find(day => day.date.toDateString() === d.toDateString());
    if (dayMatch) dayMatch.count++;
  });

  const maxCount = Math.max(...last7Days.map(d => d.count), 1);
  const chartData = last7Days.map(day => ({
    label: day.label,
    count: day.count,
    height: Math.max(2, (day.count / maxCount) * 100), // Min 2% height so empty days have a tiny sliver
  }));

  return (
    <div style={{ width: '100%' }}>
      <div className="flex justify-between items-center mb-6">
        <h1 style={{ fontSize: '1.75rem', fontWeight: 700, margin: 0 }}>Overview</h1>
        {unreadCount > 0 && (
          <div onClick={() => navigate('/notifications')} style={{ cursor: 'pointer', backgroundColor: state.isDarkMode ? 'rgba(251, 191, 36, 0.1)' : '#fffbeb', border: '1px solid #fcd34d', borderRadius: '6px', padding: '0.5rem 1rem', fontSize: '0.8rem', color: state.isDarkMode ? '#fcd34d' : '#92400e', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {unreadCount} unread notification{unreadCount > 1 ? 's' : ''} — click to view
          </div>
        )}
      </div>

      {/* Stats Cards */}
      <div className="flex gap-4 mb-6">
        <div className="card flex-1">
          <div className="card-body">
            <div className="flex justify-between items-center mb-2 text-muted">
              <span className="text-small font-semibold">Registered Patients</span>
              <Users size={16} />
            </div>
            <div className="flex items-end gap-2">
              <span style={{ fontSize: '1.75rem', fontWeight: 700 }}>{state.patients.length}</span>
              {state.patients.length === 0
                ? <span className="text-small text-muted mb-1">None yet</span>
                : <span className="badge badge-success mb-1">Active</span>
              }
            </div>
          </div>
        </div>

        <div className="card flex-1">
          <div className="card-body">
            <div className="flex justify-between items-center mb-2 text-muted">
              <span className="text-small font-semibold">Active Models</span>
              <Cpu size={16} />
            </div>
            <div className="flex items-end gap-2">
              <span style={{ fontSize: '1.75rem', fontWeight: 700 }}>3</span>
              <span className="text-small text-muted mb-1">Running</span>
            </div>
          </div>
        </div>

        <div className="card flex-1">
          <div className="card-body">
            <div className="flex justify-between items-center mb-2 text-muted">
              <span className="text-small font-semibold">Total Analyses Run</span>
              <FileCheck size={16} />
            </div>
            <div className="flex items-end gap-2">
              <span style={{ fontSize: '1.75rem', fontWeight: 700 }}>{state.results.length}</span>
              {state.results.length > 0 && (
                <span className="text-small text-muted mb-1">
                  Alzheimer's: {alzResults.length} | Genotype: {snpResults.length}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="card flex-1">
          <div className="card-body">
            <div className="flex justify-between items-center mb-2 text-muted">
              <span className="text-small font-semibold">Positive Alzheimer's</span>
              <Brain size={16} />
            </div>
            <div className="flex items-end gap-2">
              <span style={{ fontSize: '1.75rem', fontWeight: 700 }}>{positives.length}</span>
              {alzResults.length > 0 && (
                <span className="text-small mb-1" style={{ color: positives.length > 0 ? 'var(--accent-red)' : 'var(--accent-green)', fontWeight: 600 }}>
                  {alzResults.length > 0 ? `${((positives.length / alzResults.length) * 100).toFixed(0)}% rate` : ''}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-6 mb-6">
        {/* Weekly Volume Chart */}
        <div className="card flex-1 flex-col" style={{ minHeight: '300px' }}>
          <div className="card-header flex justify-between items-center" style={{ borderBottom: '1px solid var(--border-color)' }}>
            <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Analysis Volume</h2>
            <span className="text-small text-muted">Last 7 Days</span>
          </div>
          <div className="card-body flex-1" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', padding: '2.5rem 2rem 0', margin: '0', minHeight: '220px' }}>
            {chartData.map((bar, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', flex: 1, position: 'relative', height: '100%', justifyContent: 'flex-end' }}>
                <div style={{ position: 'relative', width: '65%', height: '100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                  <div
                    title={`${bar.count} analyses on ${bar.label}`}
                    style={{ 
                      width: '100%', 
                      height: `${bar.height}%`, 
                      backgroundColor: bar.count > 0 ? 'var(--accent-blue)' : '#e5e7eb', 
                      borderRadius: '4px 4px 0 0', 
                      cursor: bar.count > 0 ? 'pointer' : 'default', 
                      transition: 'opacity 0.2s, height 0.5s ease-out',
                      position: 'relative'
                    }}
                    onMouseOver={e => (e.currentTarget.style.opacity = bar.count > 0 ? '0.8' : '1')}
                    onMouseOut={e => (e.currentTarget.style.opacity = '1')}
                  >
                    {bar.count > 0 && (
                      <div style={{ position: 'absolute', top: '-20px', width: '100%', textAlign: 'center', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                        {bar.count}
                      </div>
                    )}
                  </div>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textAlign: 'center', paddingBottom: '0.5rem', fontWeight: 500 }}>{bar.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="card" style={{ width: '300px' }}>
          <div className="card-header">
            <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Quick Actions</h2>
          </div>
          <div className="card-body flex-col gap-4">
            <button onClick={() => navigate('/classification')} className="btn w-full"
              style={{ backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#000', color: state.isDarkMode ? '#60a5fa' : '#fff', border: state.isDarkMode ? '1px solid rgba(59, 130, 246, 0.2)' : 'none', padding: '1.25rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', borderRadius: '8px' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Brain size={16} /> Alzheimer's Analysis
                </div>
                <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>Upload MRI / Audio / CSV</div>
              </div>
              <span>→</span>
            </button>

            <button onClick={() => navigate('/snp-prediction')} className="btn btn-secondary w-full"
              style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.05)' : '#f1f5f9', border: state.isDarkMode ? '1px solid rgba(255,255,255,0.1)' : 'none', padding: '1.25rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', borderRadius: '8px' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: '0.25rem', color: state.isDarkMode ? '#fff' : '#000', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Dna size={16} /> Genotype Prediction
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Process genomic SNP data</div>
              </div>
              <span style={{ color: state.isDarkMode ? '#fff' : '#000' }}>→</span>
            </button>
          </div>
        </div>
      </div>

      {/* Recent Activity — real data */}
      <div className="card">
        <div className="card-header flex justify-between items-center">
          <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Recent Activity</h2>
          <button onClick={() => navigate('/reports')} style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)', background: 'none', border: 'none', cursor: 'pointer' }}>VIEW ALL</button>
        </div>
        <div style={{ width: '100%', overflowX: 'auto' }}>
          {state.results.length === 0 ? (
            <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>
              No analyses yet. Start by running a classification or prediction.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#fcfcfc' }}>
                  {['PATIENT', 'ANALYSIS TYPE', 'DATE', 'RESULT', 'CONFIDENCE', 'ACTION'].map(h => (
                    <th key={h} style={{ padding: '0.875rem 1.5rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {state.results.slice(0, 8).map((r) => {
                  const isAlz = r.type === 'alzheimers';
                  const isPos = isAlz && r.alzResult?.final_label === 1;
                  const label = isAlz ? r.alzResult?.final_label_text : r.genotypeResult?.predicted_genotype;
                  let conf = isAlz ? r.alzResult?.confidence_pct : r.genotypeResult?.confidence_pct;
                  
                  // If Alzheimer's is NEGATIVE (Control), confidence in "Control" is (100 - Prob_Alz)
                  if (isAlz && !isPos && conf !== undefined) {
                    conf = 100 - conf;
                  }
                  return (
                    <tr key={r.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.875rem 1.5rem', fontWeight: 600 }}>{r.patientName}<br /><span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 400 }}>{r.patientId}</span></td>
                      <td style={{ padding: '0.875rem 1.5rem', color: 'var(--text-secondary)' }}>
                        {isAlz ? 'Alzheimer\'s' : 'Genotype'}
                      </td>
                      <td style={{ padding: '0.875rem 1.5rem', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{new Date(r.timestamp).toLocaleString()}</td>
                      <td style={{ padding: '0.875rem 1.5rem' }}>
                        <span style={{ fontWeight: 700, color: isAlz ? (isPos ? 'var(--accent-red)' : 'var(--accent-green)') : 'var(--accent-blue)' }}>
                          {label}
                        </span>
                      </td>
                      <td style={{ padding: '0.875rem 1.5rem' }}>
                        <span className="badge" style={{ backgroundColor: '#104d44', color: state.isDarkMode ? '#60a5fa' : '#fff', padding: '0.2rem 0.5rem' }}>
                          {conf?.toFixed(1)}%
                        </span>
                      </td>
                      <td style={{ padding: '0.875rem 1.5rem' }}>
                        <button onClick={() => navigate('/reports', { state: { resultId: r.id } })}
                          style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--accent-blue)', background: 'none', border: 'none', cursor: 'pointer' }}>
                          View →
                        </button>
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
  );
}
