import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dna, Activity, Loader2, AlertCircle, UserCheck, ChevronDown } from 'lucide-react';
import { BackendAPI } from '../services/api';
import { useApp } from '../context/AppContext';

interface GenotypeResult {
  chromosome: string; position: number; ref: string; alt: string;
  pct_variant_reads: number; predicted_genotype: string; zygosity_label: string;
  zygosity_class: number; class_probabilities: Record<string, number>; confidence_pct: number;
}

function ProbBar({ label, pct, isPrimary }: { label: string; pct: number; isPrimary: boolean }) {
  const { state } = useApp();
  return (
    <div style={{ marginBottom: '1rem' }}>
      <div className="flex justify-between items-end mb-1">
        <span style={{ fontWeight: isPrimary ? 700 : 500, fontSize: isPrimary ? '0.95rem' : '0.8rem', color: isPrimary ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{label}</span>
        <span style={{ fontWeight: isPrimary ? 700 : 400, fontSize: isPrimary ? '0.875rem' : '0.8rem', color: isPrimary ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{(pct * 100).toFixed(1)}%</span>
      </div>
      <div style={{ height: isPrimary ? '6px' : '4px', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.1)' : '#e5e7eb', borderRadius: '3px', overflow: 'hidden' }}>
        <div style={{ width: `${pct * 100}%`, height: '100%', borderRadius: '3px', backgroundColor: isPrimary ? 'var(--primary)' : 'var(--text-tertiary)', transition: 'width 0.6s ease' }} />
      </div>
    </div>
  );
}

export default function GenotypePrediction() {
  const navigate = useNavigate();
  const { state, addResult, pushNotification, setGenotypePatient, setBgTaskLoading, clearBgTask } = useApp();
  
  const selectedPatientId = state.genotypeSelectedPatientId;
  const setSelectedPatientId = setGenotypePatient;

  const isLoadingTask = state.bgTasks.some(t => t.id === 'genotype-prediction' && t.status === 'loading');
  const [form, setForm] = useState({ chromosome: '', position: '', ref: '', alt: '', total_reads: '', alt_reads: '', qual: '' });
  const [internalLoading, setInternalLoading] = useState(false);
  const loading = isLoadingTask || internalLoading;
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GenotypeResult | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);

  const set = (f: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(p => ({ ...p, [f]: e.target.value }));

  const selectedPatient = state.patients.find(p => p.id === selectedPatientId);
  const derivedPct = form.total_reads && form.alt_reads
    ? ((parseInt(form.alt_reads) / parseInt(form.total_reads)) * 100).toFixed(2) + '%'
    : '— auto-calculated';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) { setError('Please select a patient before predicting.'); return; }
    setError(null); 
    setInternalLoading(true);
    setBgTaskLoading('genotype-prediction', `Predicting genotype for ${selectedPatient?.name || 'patient'}...`);
    setResult(null);
    const t0 = performance.now();

    try {
      const payload = {
        chromosome: form.chromosome.trim(),
        position: parseInt(form.position),
        ref: form.ref.trim().toUpperCase(),
        alt: form.alt.trim().toUpperCase(),
        total_reads: parseInt(form.total_reads),
        alt_reads: parseInt(form.alt_reads),
        qual: parseFloat(form.qual),
      };
      if (!payload.chromosome) throw new Error('Chromosome is required.');
      if (isNaN(payload.position)) throw new Error('Position must be a number.');
      if (!payload.ref || !payload.alt) throw new Error('REF and ALT alleles are required.');
      if (isNaN(payload.total_reads) || payload.total_reads <= 0) throw new Error('Total Reads must be > 0.');
      if (isNaN(payload.alt_reads) || payload.alt_reads < 0) throw new Error('Alt Reads must be ≥ 0.');
      if (isNaN(payload.qual) || payload.qual < 0) throw new Error('QUAL must be ≥ 0.');

      const resp = await BackendAPI.runSnpPrediction(payload);
      const gResult = resp.data as GenotypeResult;
      const ms = Math.round(performance.now() - t0);
      setResult(gResult); setElapsed(ms);

      const saved = await addResult({
        patientId: selectedPatientId,
        patientName: selectedPatient!.name,
        type: 'genotype',
        elapsed: ms,
        genotypeResult: gResult,
      });

      pushNotification({
        type: 'success',
        title: 'Genotype Prediction Complete',
        message: `${selectedPatient!.name}: ${gResult.predicted_genotype} (${gResult.zygosity_label}) at ${gResult.chromosome}:${gResult.position}`,
        patientId: selectedPatientId,
        resultId: saved.id,
      });

      // Auto-redirect after brief display
      setTimeout(() => navigate('/reports', { state: { resultId: saved.id } }), 1200);
    } catch (err: any) {
      const detail = err?.response?.data?.detail ?? err?.message;
      setError(typeof detail === 'string' ? detail : 'Prediction failed. Ensure backend is running.');
    } finally {
      setInternalLoading(false);
      clearBgTask('genotype-prediction');
    }
  };

  const sortedProbs = result ? Object.entries(result.class_probabilities).sort((a, b) => b[1] - a[1]) : [];
  const outputStatus = result ? 'COMPLETE — REDIRECTING' : loading ? 'PROCESSING' : 'AWAITING INPUT';
  const statusColor = result ? 'var(--accent-green)' : loading ? '#f59e0b' : 'var(--text-tertiary)';

  return (
    <div style={{ width: '100%' }}>
      <div className="flex justify-between items-end mb-6">
        <div>
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem', fontWeight: 700 }}>Genotype Predictor</h1>
          <p className="text-muted">Multi-label classification of SNPs based on genomic input parameters.</p>
        </div>
      </div>

      {/* Patient Selector */}
      <div className="card mb-6" style={{ borderLeft: selectedPatient ? '4px solid var(--accent-blue)' : '4px solid #e5e7eb' }}>
        <div className="card-body" style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: selectedPatient ? '#dbeafe' : '#f3f4f6', color: selectedPatient ? '#1e40af' : 'var(--text-tertiary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <UserCheck size={20} />
          </div>
          <div className="flex-1">
            <div className="input-label mb-1">SELECT PATIENT FOR THIS ANALYSIS</div>
            {state.patients.length === 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>No patients registered yet. Please use the sidebar to register one.</span>
              </div>
            ) : (
              <div style={{ position: 'relative' }}>
                <select className="input-field" value={selectedPatientId} onChange={e => setSelectedPatientId(e.target.value)} style={{ appearance: 'none', paddingRight: '2rem' }}>
                  <option value="">— Choose a patient —</option>
                  {state.patients.map(p => <option key={p.id} value={p.id}>{p.name} ({p.id}) · {p.age} yrs</option>)}
                </select>
                <ChevronDown size={14} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none' }} />
              </div>
            )}
          </div>
          {selectedPatient && (
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textAlign: 'right' }}>
              <div><strong>DOB:</strong> {selectedPatient.dob}</div>
              <div><strong>Gender:</strong> {selectedPatient.gender}</div>
            </div>
          )}
        </div>
      </div>

      {/* No-patient banner + conditional disable wrapper */}
      {!selectedPatientId && (
        <div style={{
          backgroundColor: state.isDarkMode ? 'rgba(251, 191, 36, 0.1)' : '#fffbeb',
          border: state.isDarkMode ? '1px solid rgba(251, 191, 36, 0.2)' : '1px solid #fde68a',
          borderRadius: '8px',
          padding: '0.875rem 1.25rem',
          marginBottom: '1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          fontSize: '0.875rem',
          color: state.isDarkMode ? '#fcd34d' : '#92400e',
        }}>
          <span style={{ fontSize: '1.25rem' }}>⚠️</span>
          <div>
            <strong>
              {state.patients.length === 0
                ? 'No patients registered yet.'
                : 'No patient selected.'}
            </strong>{' '}
            {state.patients.length === 0
              ? <span>Use the <strong>"Add New Patient"</strong> button in the sidebar to register a patient first.</span>
              : <span>Select a patient from the dropdown above before entering SNP parameters.</span>
            }
          </div>
        </div>
      )}

      {/* Main content — pointer-events disabled when no patient */}
      <div style={{ opacity: selectedPatientId ? 1 : 0.45, pointerEvents: selectedPatientId ? 'auto' : 'none', transition: 'opacity 0.2s' }}>
      <div className="flex gap-6">
        {/* Form */}
        <div className="card flex-1">
          <div className="card-header" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
            <Dna size={18} /> Sequence Parameters
          </div>
          <form onSubmit={handleSubmit}>
            <div className="card-body">
              <div className="flex gap-4 mb-4">
                <div className="input-group flex-1">
                  <label className="input-label">CHROMOSOME</label>
                  <input type="text" className="input-field" placeholder="e.g., 19" value={form.chromosome} onChange={set('chromosome')} required />
                </div>
                <div className="input-group flex-1">
                  <label className="input-label">POSITION</label>
                  <input type="number" className="input-field" placeholder="e.g., 90678" value={form.position} onChange={set('position')} required />
                </div>
              </div>
              <div className="flex gap-4 mb-4">
                <div className="input-group flex-1">
                  <label className="input-label">REFERENCE ALLELE (REF)</label>
                  <input type="text" className="input-field" placeholder="e.g., G" value={form.ref} onChange={set('ref')} maxLength={10} required />
                </div>
                <div className="input-group flex-1">
                  <label className="input-label">ALTERNATIVE ALLELE (ALT)</label>
                  <input type="text" className="input-field" placeholder="e.g., A" value={form.alt} onChange={set('alt')} maxLength={10} required />
                </div>
              </div>
              <div className="flex gap-4 mb-4">
                <div className="input-group flex-1">
                  <label className="input-label">TOTAL READS (DP)</label>
                  <input type="number" className="input-field" placeholder="e.g., 63" value={form.total_reads} onChange={set('total_reads')} min={1} required />
                </div>
                <div className="input-group flex-1">
                  <label className="input-label">ALT ALLELE READS (AD[1])</label>
                  <input type="number" className="input-field" placeholder="e.g., 15" value={form.alt_reads} onChange={set('alt_reads')} min={0} required />
                </div>
              </div>
              <div className="flex gap-4 mb-6">
                <div className="input-group flex-1">
                  <label className="input-label">QUALITY SCORE (QUAL)</label>
                  <input type="number" className="input-field" placeholder="e.g., 2153" value={form.qual} onChange={set('qual')} min={0} step="any" required />
                </div>
                <div className="input-group flex-1">
                  <label className="input-label">VARIANT READ % (DERIVED)</label>
                  <div className="input-field" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.03)' : state.isDarkMode ? 'rgba(255,255,255,0.03)' : '#f9fafb', color: 'var(--text-secondary)' }}>{derivedPct}</div>
                </div>
              </div>
              {error && (
                <div style={{ backgroundColor: state.isDarkMode ? 'rgba(239, 68, 68, 0.1)' : '#fee2e2', border: state.isDarkMode ? '1px solid rgba(239, 68, 68, 0.2)' : '1px solid #fecaca', borderRadius: '6px', padding: '0.75rem 1rem', marginBottom: '1rem', color: state.isDarkMode ? '#f87171' : '#b91c1c', fontSize: '0.875rem', display: 'flex', gap: '0.5rem' }}>
                  <AlertCircle size={16} style={{ flexShrink: 0 }} /> {error}
                </div>
              )}
              <div className="flex justify-end">
                <button type="submit" className="btn btn-primary" style={{ padding: '0.75rem 2rem', opacity: loading ? 0.7 : 1 }} disabled={loading}>
                  {loading ? <><Loader2 size={16} style={{ marginRight: '0.5rem', animation: 'spin 1s linear infinite' }} />Predicting…</> : '📊 Predict Genotype'}
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Output Panel */}
        <div className="card" style={{ width: '360px' }}>
          <div className="card-header flex justify-between items-center" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
            <div className="flex items-center gap-2 font-bold"><Activity size={18} /> Prediction Output</div>
            <span style={{ fontSize: '0.7rem', fontWeight: 700, color: statusColor, padding: '0.2rem 0.5rem', backgroundColor: statusColor + '18', borderRadius: '4px' }}>● {outputStatus}</span>
          </div>
          <div className="card-body">
            {!result && !loading && (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-tertiary)' }}>
                <Dna size={40} style={{ margin: '0 auto 1rem' }} />
                <div style={{ fontWeight: 600 }}>Awaiting Input</div>
                <div className="text-small" style={{ marginTop: '0.25rem' }}>Fill in the form and click Predict Genotype</div>
              </div>
            )}
            {loading && (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-secondary)' }}>
                <Loader2 size={40} style={{ margin: '0 auto 1rem', animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} />
                <div style={{ fontWeight: 600 }}>Running Inference…</div>
              </div>
            )}
            {result && !loading && (
              <>
                <div style={{ textAlign: 'center', marginBottom: '2rem', marginTop: '0.5rem' }}>
                  <div className="input-label text-muted" style={{ marginBottom: '0.5rem' }}>PREDICTED GENOTYPE</div>
                  <div style={{ fontSize: '4rem', fontWeight: 700, lineHeight: 1.1 }}>{result.predicted_genotype}</div>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>{result.zygosity_label}</div>
                  <div className="text-small text-muted" style={{ marginTop: '0.25rem' }}>Variant reads: {result.pct_variant_reads.toFixed(2)}%</div>
                  <div className="text-small" style={{ color: 'var(--accent-blue)', marginTop: '0.5rem' }}>↳ Redirecting to report…</div>
                </div>
                <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '0 -1.5rem 1.5rem' }} />
                <div className="input-label" style={{ marginBottom: '1rem' }}>CLASS PROBABILITIES</div>
                {sortedProbs.map(([label, prob], i) => <ProbBar key={label} label={label} pct={prob} isPrimary={i === 0} />)}
                <div className="flex justify-between items-center pt-4" style={{ borderTop: '1px solid var(--border-color)', marginTop: '1rem' }}>
                  <span className="text-small text-muted">⏱ {elapsed}ms</span>
                  <span className="text-small font-bold" style={{ color: 'var(--accent-blue)' }}>{result.chromosome}:{result.position}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      </div> {/* end opacity wrapper */}
      <style>{`@keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }`}</style>
    </div>
  );
}
