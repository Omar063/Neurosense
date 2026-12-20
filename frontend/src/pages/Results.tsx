import { useLocation, useNavigate } from 'react-router-dom';
import { User, FileText, Activity, Dna, Brain, ArrowLeft, Save, Download, Mail } from 'lucide-react';
import { BASE } from '../services/dbApi';
import { useApp } from '../context/AppContext';
import type { AnalysisResult } from '../context/AppContext';
import { useState, useEffect } from 'react';
import { DB } from '../services/dbApi';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

function ProbBar({ label, pct, color }: { label: string; pct: number; color: string }) {
  const { state } = useApp();
  return (
    <div style={{ marginBottom: '0.875rem' }}>
      <div className="flex justify-between mb-1">
        <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>{label}</span>
        <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{(pct * 100).toFixed(1)}%</span>
      </div>
      <div style={{ height: '5px', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.1)' : '#e5e7eb', borderRadius: '3px' }}>
        <div style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: color, borderRadius: '3px', transition: 'width 0.8s ease' }} />
      </div>
    </div>
  );
}

export default function Results() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [notesText, setNotesText] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [generatedPdf, setGeneratedPdf] = useState<string | null>(null);
  const { state, refreshFromDB, pushNotification, setBgTaskLoading, clearBgTask } = useApp();

  const isMailing    = state.bgTasks.some(t => t.id === 'mail-report'    && t.status === 'loading');
  const isGenerating = state.bgTasks.some(t => t.id === 'export-pdf'     && t.status === 'loading');

  // Find the result to display
  const resultId = location.state?.resultId as string | undefined;
  const result: AnalysisResult | undefined = resultId
    ? state.results.find(r => r.id === resultId)
    : state.results[0]; // most recent

  const patient = result ? state.patients.find(p => p.id === result.patientId) : undefined;

  const isAlz = result?.type === 'alzheimers';
  const isPositive = isAlz && result?.alzResult?.final_label === 1;
  const genResult = result?.genotypeResult;
  const alzResult = result?.alzResult;

  const defaultNotes = isAlz
    ? (isPositive
      ? '"Patient data is consistent with Alzheimer\'s disease pathology. Multi-modal ensemble indicates elevated probability. Clinical correlation and follow-up imaging recommended."'
      : '"Patient data does not show significant indicators of Alzheimer\'s disease. All modalities within normal range. Routine follow-up advised."')
    : result ? `"SNP at ${genResult?.chromosome}:${genResult?.position} predicted as ${genResult?.predicted_genotype} (${genResult?.zygosity_label}) with ${genResult?.confidence_pct?.toFixed(1)}% confidence. Clinical interpretation should be performed by a certified genetic counselor."` : '';

  useEffect(() => {
    if (result) {
      const savedNotes = (result.alzResult || result.genotypeResult as any)?.clinical_notes;
      setNotesText(savedNotes || defaultNotes);
      setIsEditingNotes(false);
    }
  }, [result?.id]);

  // ── No results at all ──
  if (!result) {
    return (
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', color: 'var(--text-secondary)', textAlign: 'center' }}>
        <FileText size={60} style={{ opacity: 0.2, marginBottom: '1.5rem' }} />
        <h2 style={{ fontWeight: 700, marginBottom: '0.5rem' }}>No Results Yet</h2>
        <p style={{ marginBottom: '1.5rem', maxWidth: '380px', lineHeight: 1.6 }}>
          Run an Alzheimer's classification or genotype prediction to generate a report. Results will appear here automatically.
        </p>
        <div className="flex gap-3">
          <button className="btn btn-primary" style={{ backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#111827', color: state.isDarkMode ? '#60a5fa' : '#fff' }} onClick={() => navigate('/classification')}>
            Start Classification
          </button>
          <button className="btn btn-secondary" onClick={() => navigate('/snp-prediction')}>Genotype Predictor</button>
        </div>
      </div>
    );
  }

  const doctorDisplayName = (() => {
    // Prioritize the doctor name saved with the result (historical accuracy)
    const docName = result.doctorName || state.currentDoctor?.name || 'Doctor';
    // Check if name already starts with Dr, Dr., Doctor, doctor
    const startsWithDr = /^(dr|doctor)\.?\s/i.test(docName);
    const suffix = 'remarks';
    return startsWithDr ? `${docName} ${suffix}` : `Dr. ${docName} ${suffix}`;
  })();

  const handleSaveNotes = async () => {
    if (!result) return;
    setSavingNotes(true);
    try {
      await DB.results.updateNotes(result.id, notesText);
      setIsEditingNotes(false);
      await refreshFromDB();
    } catch (err) {
      console.error('Failed to save notes', err);
    } finally {
      setSavingNotes(false);
    }
  };


  // ── Shared PDF engine — captures each section separately, one per page ──
  const buildPdfBase64 = async (): Promise<string> => {
    const isDark    = state.isDarkMode;
    const bgColor   = isDark ? '#0f172a' : '#ffffff';
    const textColor = isDark ? '#f8fafc' : '#111827';

    const themeVars: Record<string, string> = isDark ? {
      '--bg-primary': '#0f172a', '--bg-secondary': '#1e293b',
      '--bg-surface': '#1e293b', '--bg-main': '#0f172a',
      '--text-primary': '#f8fafc', '--text-secondary': '#cbd5e1',
      '--text-tertiary': '#94a3b8', '--text-muted': '#64748b',
      '--border-color': '#334155', '--primary': '#3b82f6',
      '--accent-red': '#ef4444', '--accent-green': '#22c55e', '--accent-blue': '#3b82f6'
    } : {
      '--bg-primary': '#ffffff', '--bg-secondary': '#f8f9fa',
      '--bg-surface': '#ffffff', '--bg-main': '#f8f9fb',
      '--text-primary': '#111827', '--text-secondary': '#6b7280',
      '--text-tertiary': '#9ca3af', '--text-muted': '#6b7280',
      '--border-color': '#e5e7eb', '--primary': '#3b82f6',
      '--accent-red': '#ef4444', '--accent-green': '#22c55e', '--accent-blue': '#3b82f6'
    };

    // Helper: apply theming to a cloned node and return it ready to capture
    const applyTheme = (el: HTMLElement): HTMLElement => {
      el.style.backgroundColor = bgColor;
      el.style.color = textColor;
      el.querySelectorAll('.hide-on-print').forEach(n => (n as HTMLElement).style.display = 'none');
      el.querySelectorAll('.print-only-text').forEach(n => (n as HTMLElement).style.display = 'block');
      el.querySelectorAll('.card, .card-header, .card-body').forEach(n => {
        const h = n as HTMLElement;
        h.style.backgroundColor = isDark ? '#1e293b' : '#ffffff';
        h.style.borderColor     = isDark ? '#334155' : '#e5e7eb';
        h.style.color           = textColor;
        h.style.backdropFilter  = 'none';
        h.style.boxShadow       = isDark ? '0 4px 6px -1px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.08)';
      });
      return el;
    };

    // Helper: wrap element, mount off-screen, capture canvas, unmount
    const captureSection = async (sourceEl: HTMLElement): Promise<HTMLCanvasElement> => {
      const wrapper = document.createElement('div');
      // Added padding-bottom to prevent the last line from being cut off by html2canvas
      wrapper.style.cssText = `position:absolute;left:0;top:-99999px;width:820px;padding:24px;padding-bottom:60px;background-color:${bgColor};color:${textColor};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;`;
      Object.entries(themeVars).forEach(([k, v]) => wrapper.style.setProperty(k, v));
      const clone = applyTheme(sourceEl.cloneNode(true) as HTMLElement);
      wrapper.appendChild(clone);
      document.body.appendChild(wrapper);
      await new Promise(r => setTimeout(r, 350));
      const canvas = await html2canvas(wrapper, {
        scale: 2, useCORS: true, logging: false,
        backgroundColor: bgColor, windowWidth: 820,
      });
      document.body.removeChild(wrapper);
      return canvas;
    };

    // Helper: add a canvas as a full-width page (height auto, fits content)
    const addCanvasPage = (pdf: jsPDF, canvas: HTMLCanvasElement, isFirst: boolean) => {
      const pageW   = pdf.internal.pageSize.getWidth();
      const imgH_mm = (canvas.height / canvas.width) * pageW;
      if (!isFirst) pdf.addPage();
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, pageW, imgH_mm);
    };

    const pdf = new jsPDF('p', 'mm', 'a4');

    // ── PAGE 1: Main report body (XAI card excluded) ──────────────────────────
    const reportEl = document.getElementById('report-content');
    if (!reportEl) throw new Error('report-content not found');
    const reportClone = reportEl.cloneNode(true) as HTMLElement;
    reportClone.querySelector('.xai-card-root')?.remove();
    reportClone.querySelector('#ai-insight-section')?.remove();
    addCanvasPage(pdf, await captureSection(reportClone), true);

    // ── DYNAMIC MODALITY PARTITIONING ─────────────────────────────────────────
    const modalityIds = ['xai-audio-section', 'xai-genetics-section', 'xai-mri-section'];
    const activeModalityIds = modalityIds.filter(id => !!document.getElementById(id));
    
    const page2Ids = activeModalityIds.slice(0, 2);
    const page3Ids = activeModalityIds.slice(2);
    if (document.getElementById('ai-insight-section')) {
      page3Ids.push('ai-insight-section');
    }

    // ── PAGE 2: First two active modalities ────────────────────────────────────
    if (page2Ids.length > 0) {
      const page2Wrapper = document.createElement('div');
      page2Ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          const clone = el.cloneNode(true) as HTMLElement;
          clone.style.marginBottom = '2.5rem';
          page2Wrapper.appendChild(clone);
        }
      });
      addCanvasPage(pdf, await captureSection(page2Wrapper), false);
    }

    // ── PAGE 3: Third modality + AI Insight ────────────────────────────────────
    if (page3Ids.length > 0) {
      const page3Wrapper = document.createElement('div');
      page3Ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          const clone = el.cloneNode(true) as HTMLElement;
          clone.style.marginBottom = '2.5rem';
          page3Wrapper.appendChild(clone);
        }
      });
      addCanvasPage(pdf, await captureSection(page3Wrapper), false);
    }

    return pdf.output('datauristring').split(',')[1];
  };


  const generateAndDownloadPDF = async () => {
    if (!result || !patient) return;
    setBgTaskLoading('export-pdf', 'Generating PDF…');
    try {
      const base64 = await buildPdfBase64();
      setGeneratedPdf(base64);

      // Decode and trigger browser download
      const bytes = atob(base64);
      const arr = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
      const blob = new Blob([arr], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `NeuroSense_Report_${patient.name.replace(/\s+/g, '_')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);

      pushNotification({ type: 'info', title: 'PDF Exported', message: 'Report saved to your device.' });
    } catch (err) {
      console.error('PDF Export Error:', err);
      pushNotification({ type: 'error', title: 'Export Failed', message: 'Could not generate PDF.' });
    } finally {
      clearBgTask('export-pdf');
    }
  };

  const handleEmailReport = async () => {
    if (!patient || !patient.email) {
      pushNotification({ type: 'error', title: 'Mailing Failed', message: 'Patient email address is missing.' });
      return;
    }
    if (!result) return;
    setBgTaskLoading('mail-report', `Emailing report to ${patient.email}…`);
    try {
      // Reuse cached PDF if available, otherwise generate fresh
      const pdfToSend = generatedPdf ?? await buildPdfBase64();
      if (!generatedPdf) setGeneratedPdf(pdfToSend);

      await DB.results.emailReport({
        email: patient.email,
        patient_name: patient.name,
        result_type: isAlz ? "Alzheimer's Classification" : "Genotype Prediction",
        pdf_base64: pdfToSend
      });

      pushNotification({ type: 'success', title: 'Report Sent', message: `Emailed to ${patient.email}` });
    } catch (err) {
      console.error('Mailing error:', err);
      pushNotification({ type: 'error', title: 'Email Failed', message: 'Could not send the report.' });
    } finally {
      clearBgTask('mail-report');
    }
  };


  return (
    <div style={{ width: '100%' }}>
      {/* Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', marginBottom: '0.5rem', padding: 0 }}>
            <ArrowLeft size={14} /> Back
          </button>
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.25rem', fontWeight: 700 }}>
            {isAlz ? "Alzheimer's Classification Report" : 'Genotype Prediction Report'}
          </h1>
          <p className="text-muted text-small">
            Generated {new Date(result.timestamp).toLocaleString()} · Ref: {result.id} · {result.elapsed}ms
          </p>
        </div>
        <div className="flex gap-3 items-center">
          
          <div style={{ position: 'relative', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <button 
              className="btn btn-secondary flex items-center gap-2" 
              onClick={handleEmailReport}
              disabled={isMailing || !patient?.email}
              style={{ 
                padding: '0.6rem 1.2rem',
                height: '42px',
                cursor: isMailing ? 'not-allowed' : 'pointer'
              }}
            >
              {isMailing ? <Activity size={16} className="spin" /> : <Mail size={16} />}
              {isMailing ? 'Mailing...' : 'Mail Report'}
            </button>
            
            {isMailing && (
              <button 
                className="btn btn-ghost" 
                onClick={() => {
                  clearBgTask('mail-report');
                  pushNotification({ type: 'info', title: 'Cancelled', message: 'Mailing process stopped.' });
                }}
                style={{ height: '42px', color: 'var(--accent-red)', padding: '0 0.5rem', fontSize: '0.8rem' }}
              >
                Cancel
              </button>
            )}
          </div>

          <button 
            className="btn btn-primary flex items-center gap-2" 
            style={{ 
              padding: '0.6rem 1.2rem',
              height: '42px',
              backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#111827', 
              color: state.isDarkMode ? '#60a5fa' : '#fff' 
            }} 
            onClick={generateAndDownloadPDF}
            disabled={isGenerating}
          >
            {isGenerating ? <Activity size={16} className="spin" /> : <FileText size={16} />}
            {isGenerating ? 'Generating...' : 'Export to PDF'}
          </button>
          <style dangerouslySetInnerHTML={{ __html: `
            div:hover > .btn-tooltip { opacity: 1 !important; }
          ` }} />
        </div>
      </div>

      <div id="report-content" style={{ padding: '10px', borderRadius: '12px' }}>

        {/* Patient Demographics */}
        {patient && (
          <div className="card mb-6">
            <div className="card-header flex justify-between items-center" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
              <span className="input-label" style={{ margin: 0 }}>PATIENT DEMOGRAPHICS</span>
              <User size={16} style={{ color: 'var(--text-secondary)' }} />
            </div>
            <div className="card-body">
              <div style={{ display: 'flex', gap: '3rem', flexWrap: 'wrap' }}>
                {[
                  { label: 'Name', value: patient.name },
                  { label: 'Patient ID', value: patient.id },
                  { label: 'Age', value: `${patient.age} yrs` },
                  { label: 'Gender', value: patient.gender },
                  { label: 'DOB', value: patient.dob },
                  { label: 'Contact', value: patient.contact || '—' },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <div className="text-small text-muted font-bold mb-1">{label}</div>
                    <div style={{ fontWeight: label === 'Name' ? 700 : 500 }}>{value}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── ALZHEIMER'S RESULT ── */}
        {isAlz && alzResult && (
          <>
            {/* Main classification card */}
            <div className="flex gap-6 mb-6 flex-print-col">
              <div className="card flex-1" style={{ position: 'relative', overflow: 'hidden', border: `1px solid ${isPositive ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.2)'}` }}>
                <div className="card-body" style={{ padding: 0, display: 'flex', alignItems: 'stretch' }}>
                  {/* Left: label + text with subtle tint */}
                  <div style={{ 
                    flex: 1, 
                    minWidth: 0, 
                    padding: '2rem', 
                    backgroundColor: state.isDarkMode 
                      ? (isPositive ? 'rgba(239,68,68,0.02)' : 'rgba(34,197,94,0.02)') 
                      : (isPositive ? '#fffafa' : '#fafffa') 
                  }}>
                    <div className="input-label mb-3">DIAGNOSTIC CLASSIFICATION</div>
                    <div style={{ fontSize: '1.6rem', fontWeight: 700, color: isPositive ? 'var(--accent-red)' : 'var(--accent-green)', lineHeight: 1.2, marginBottom: '0.5rem', overflowWrap: 'break-word', wordBreak: 'normal', hyphens: 'none' }}>
                      {alzResult.final_label_text?.trim()}
                    </div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>Alzheimer's Disease Pathology Indicator</div>
                    <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
                      <div>
                        <div className="input-label mb-1">MODALITIES USED</div>
                        <div style={{ fontWeight: 700 }}>{Object.keys(alzResult.per_modality_meta_prob).join(', ') || '—'}</div>
                      </div>
                      <div>
                        <div className="input-label mb-1">INFERENCE TIME</div>
                        <div style={{ fontWeight: 700 }}>{result.elapsed}ms</div>
                      </div>
                    </div>
                  </div>
                  {/* Right: Solid confidence status block */}
                  <div className={`confidence-section ${isPositive ? 'alz-positive-bg' : 'alz-negative-bg'}`}
                    style={{
                      flexShrink: 0,
                      width: '22%',
                      minWidth: '130px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      alignItems: 'center',
                      backgroundColor: state.isDarkMode 
                        ? (isPositive ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.12)') 
                        : (isPositive ? '#fee2e2' : '#d1fae5'),
                      padding: '1.5rem 1rem'
                    }}
                  >
                    <div className="input-label text-muted" style={{ fontSize: '0.7rem', textAlign: 'center', fontWeight: 700 }}>CONFIDENCE</div>
                    <div style={{ fontSize: '2.5rem', fontWeight: 800, color: isPositive ? 'var(--accent-red)' : 'var(--accent-green)', lineHeight: 1, textAlign: 'center', margin: '0.5rem 0' }}>
                      {isPositive ? alzResult.confidence_pct.toFixed(1) : (100 - alzResult.confidence_pct).toFixed(1)}%
                    </div>
                    <div style={{ fontSize: '1.2rem', color: isPositive ? 'var(--accent-red)' : 'var(--accent-green)' }}>{isPositive ? '▲' : '▼'}</div>
                  </div>
                </div>
              </div>

              <div className="card flex-print-col" style={{ width: '340px' }}>
                <div className="card-header flex items-center gap-2" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
                  <Activity size={16} /> <span className="input-label" style={{ margin: 0 }}>MODALITY BREAKDOWN</span>
                </div>
                <div className="card-body">
                  {Object.entries(alzResult.per_modality_meta_prob).map(([mod, prob]) => (
                    <ProbBar key={mod} label={mod.toUpperCase()} pct={prob} color={isPositive ? '#ef4444' : '#22c55e'} />
                  ))}

                  <div style={{ marginTop: '1.5rem', padding: '1rem', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div className="input-label mb-2" style={{ fontSize: '0.65rem', opacity: 0.8 }}>ENSEMBLE FUSION LOGIC</div>
                    <div style={{ fontSize: '0.85rem', lineHeight: 1.5 }}>
                      <div className="flex justify-between mb-1">
                        <span style={{ color: 'var(--text-secondary)' }}>Mean Probability:</span>
                        <span style={{ fontWeight: 700 }}>{alzResult.confidence_pct.toFixed(1)}%</span>
                      </div>
                      <div className="flex justify-between mb-1">
                        <span style={{ color: 'var(--text-secondary)' }}>Decision Threshold:</span>
                        <span style={{ fontWeight: 700 }}>50.0%</span>
                      </div>
                      <div style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px dashed var(--border-color)', fontSize: '0.75rem', fontStyle: 'italic', color: 'var(--text-secondary)' }}>
                        Result: {alzResult.confidence_pct >= 50 ? 'Mean > Threshold (Positive)' : 'Mean < Threshold (Negative)'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-6">
              <div className="card flex-1">
                <div className="card-header flex justify-between items-center" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
                  <span className="input-label" style={{ margin: 0, textTransform: 'none' }}>{doctorDisplayName}</span>
                  <button 
                    onClick={() => isEditingNotes ? handleSaveNotes() : setIsEditingNotes(true)}
                    disabled={savingNotes}
                    className="hide-on-print"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', color: isEditingNotes ? 'var(--primary)' : 'var(--text-secondary)' }}
                  >
                    {savingNotes ? <Activity size={14} className="spin" /> : isEditingNotes ? <Save size={14} /> : <span>✎ Edit</span>}
                    <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{savingNotes ? 'Saving...' : isEditingNotes ? 'Save' : ''}</span>
                  </button>
                </div>
                <div className="card-body">
                  {isEditingNotes ? (
                    <>
                      <textarea
                        className="input-field hide-on-print"
                        style={{ width: '100%', minHeight: '120px', resize: 'vertical', fontSize: '0.875rem', lineHeight: 1.6 }}
                        value={notesText}
                        onChange={(e) => setNotesText(e.target.value)}
                        placeholder="Enter clinical notes..."
                      />
                      <div className="print-only-text" style={{ fontStyle: 'italic', color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.7, marginBottom: '1.5rem', whiteSpace: 'pre-wrap' }}>
                        {notesText}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontStyle: 'italic', color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.7, marginBottom: '1.5rem', whiteSpace: 'pre-wrap' }}>
                      {notesText}
                    </div>
                  )}
                  
                  {alzResult.saved_files && Object.keys(alzResult.saved_files).length > 0 && (
                    <div style={{ paddingTop: '1rem', borderTop: '1px solid var(--border-color)', marginTop: '1rem' }}>
                      <div className="input-label mb-2">LINKED MEDIA FILES</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {Object.entries(alzResult.saved_files).map(([mod, path]) => (
                          <div key={mod} style={{ fontSize: '0.75rem', padding: '0.4rem 0.75rem', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.05)' : '#f3f4f6', borderRadius: '4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontWeight: 700, textTransform: 'uppercase' }}>{mod}</span>
                            <a 
                              href={`${BASE}/download/media?path=${encodeURIComponent(path)}`}
                              download
                              className="flex items-center gap-1"
                              style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 600 }}
                            >
                              <Download size={12} />
                              {path.split(/[/\\]/).pop()}
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ marginTop: '1.5rem', textAlign: 'right', fontWeight: 600, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    NeuroSense AI System · {new Date(result.timestamp).toLocaleDateString()}
                  </div>
                </div>
              </div>
            </div>

            {/* ── XAI EXPLAINABILITY REPORT ── */}
            {alzResult.xai && Object.keys(alzResult.xai).length > 0 && (
              <div className="card mt-6 xai-card-root">
                <div className="card-header flex items-center gap-2" style={{ backgroundColor: state.isDarkMode ? 'rgba(59,130,246,0.06)' : '#eff6ff', borderBottom: '1px solid var(--border-color)' }}>
                  <Brain size={16} style={{ color: '#3b82f6' }} />
                  <span className="input-label" style={{ margin: 0, color: '#3b82f6' }}>EXPLAINABILITY REPORT (XAI)</span>
                  <span style={{ marginLeft: 'auto', fontSize: '0.7rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                    Post-hoc SHAP &amp; GradCAM analysis — patient-specific feature attribution vs. average AD baseline
                  </span>
                </div>
                <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

                  {/* Audio SHAP */}
                  {(alzResult.xai.audio?.chart_b64_light || (alzResult.xai.audio as any)?.chart_b64) && (
                    <div id="xai-audio-section">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div>
                          <div className="input-label" style={{ marginBottom: '0.2rem' }}>🎙 ACOUSTIC DIVERGENCE PROFILE (Speech Audio)</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            Top 5 acoustic features driving the prediction vs. average Alzheimer's patient baseline
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '1.5rem', flexShrink: 0 }}>
                          <div style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#3b82f6' }}>{alzResult.xai.audio!.similarity_pct.toFixed(1)}%</div>
                            <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', fontWeight: 600 }}>AD MATCH</div>
                          </div>
                          <div style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: alzResult.xai.audio!.primary_driver_shap > 0 ? '#ef4444' : '#3b82f6', wordBreak: 'break-all' }}>
                              {alzResult.xai.audio!.primary_driver}
                            </div>
                            <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', fontWeight: 600 }}>PRIMARY DRIVER</div>
                          </div>
                        </div>
                      </div>
                      <img
                        src={`data:image/png;base64,${state.isDarkMode ? alzResult.xai.audio!.chart_b64_dark || (alzResult.xai.audio as any).chart_b64 : alzResult.xai.audio!.chart_b64_light || (alzResult.xai.audio as any).chart_b64}`}
                        alt="Acoustic Divergence SHAP Chart"
                        style={{ width: '100%', borderRadius: '8px', border: '1px solid var(--border-color)' }}
                      />
                    </div>
                  )}

                  {/* Genetics SHAP */}
                  {(alzResult.xai.genetics?.chart_b64_light || (alzResult.xai.genetics as any)?.chart_b64) && (
                    <div id="xai-genetics-section">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div>
                          <div className="input-label" style={{ marginBottom: '0.2rem' }}>🧬 GENOMIC DIVERGENCE PROFILE (SNP Genetics)</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            Top 5 genetic variants driving the prediction vs. average Alzheimer's patient baseline
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '1.5rem', flexShrink: 0 }}>
                          <div style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#3b82f6' }}>{alzResult.xai.genetics!.similarity_pct.toFixed(1)}%</div>
                            <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', fontWeight: 600 }}>AD MATCH</div>
                          </div>
                          <div style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: alzResult.xai.genetics!.primary_driver_shap > 0 ? '#ef4444' : '#3b82f6' }}>
                              {alzResult.xai.genetics!.primary_driver}
                            </div>
                            <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', fontWeight: 600 }}>PRIMARY DRIVER</div>
                          </div>
                        </div>
                      </div>
                      <img
                        src={`data:image/png;base64,${state.isDarkMode ? alzResult.xai.genetics!.chart_b64_dark || (alzResult.xai.genetics as any).chart_b64 : alzResult.xai.genetics!.chart_b64_light || (alzResult.xai.genetics as any).chart_b64}`}
                        alt="Genomic Divergence SHAP Chart"
                        style={{ width: '100%', borderRadius: '8px', border: '1px solid var(--border-color)' }}
                      />
                    </div>
                  )}

                  {/* MRI GradCAM */}
                  {(alzResult.xai.mri?.chart_b64_light || (alzResult.xai.mri as any)?.chart_b64) && (
                    <div id="xai-mri-section">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div>
                          <div className="input-label" style={{ marginBottom: '0.2rem' }}>🧠 MRI GRADCAM — {alzResult.xai.mri!.diff_label}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            Grad-CAM heatmap showing regions driving the prediction vs. dual baseline comparison
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '1.5rem', flexShrink: 0 }}>
                          <div style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#ef4444' }}>{alzResult.xai.mri!.sim_ad_pct.toFixed(1)}%</div>
                            <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', fontWeight: 600 }}>AD SIMILARITY</div>
                          </div>
                          <div style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#22c55e' }}>{alzResult.xai.mri!.sim_cn_pct.toFixed(1)}%</div>
                            <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', fontWeight: 600 }}>HEALTHY SIMILARITY</div>
                          </div>
                        </div>
                      </div>
                      <img
                        src={`data:image/png;base64,${state.isDarkMode ? alzResult.xai.mri!.chart_b64_dark || (alzResult.xai.mri as any).chart_b64 : alzResult.xai.mri!.chart_b64_light || (alzResult.xai.mri as any).chart_b64}`}
                        alt="MRI GradCAM Differential XAI"
                        style={{ width: '100%', borderRadius: '8px', border: '1px solid var(--border-color)' }}
                      />
                    </div>
                  )}

                  <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', borderTop: '1px dashed var(--border-color)', paddingTop: '0.75rem', fontStyle: 'italic' }}>
                    Red bars indicate features increasing Alzheimer's risk · Blue bars indicate features reducing risk · Grey bars represent the average AD patient profile.
                    GradCAM heatmap: red regions are most influential in the model's decision. Similarity scores compare this patient's feature attribution pattern against pre-computed population baselines.
                  </div>
                </div>
              </div>
            )}

            {/* ── AI DIAGNOSTIC INSIGHT ── */}
            {alzResult.ai_narrative && (
              <div id="ai-insight-section" className="card mt-6">
                <div className="card-header flex items-center gap-2" style={{ backgroundColor: state.isDarkMode ? 'rgba(139,92,246,0.06)' : '#f3e8ff', borderBottom: '1px solid var(--border-color)' }}>
                  <Brain size={16} style={{ color: '#8b5cf6' }} />
                  <span className="input-label" style={{ margin: 0, color: '#8b5cf6' }}>AI DIAGNOSTIC INSIGHT</span>
                  <span style={{ marginLeft: 'auto', fontSize: '0.7rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                    Generated by LLaMA-4 Scout
                  </span>
                </div>
                <div className="card-body">
                  <div style={{ 
                    whiteSpace: 'pre-wrap', 
                    fontSize: '0.9rem', 
                    lineHeight: '1.6', 
                    color: 'var(--text-primary)' 
                  }} dangerouslySetInnerHTML={{__html: alzResult.ai_narrative.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>')}} />
                </div>
              </div>
            )}
          </>
        )}



        {/* ── GENOTYPE RESULT ── */}
        {!isAlz && genResult && (
          <div className="flex gap-6 flex-print-col">
            <div className="card flex-1">
              <div className="card-header flex items-center gap-2" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
                <Dna size={18} /> <span className="input-label" style={{ margin: 0 }}>GENOTYPE PREDICTION RESULT</span>
              </div>
              <div className="card-body">
                <div className="flex gap-8 mb-6">
                  <div style={{ textAlign: 'center' }}>
                    <div className="input-label mb-2">PREDICTED GENOTYPE</div>
                    <div style={{ fontSize: '4rem', fontWeight: 700, lineHeight: 1 }}>{genResult.predicted_genotype}</div>
                    <div style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>{genResult.zygosity_label}</div>
                  </div>
                  <div style={{ flex: 1 }}>
                    {[
                      { label: 'Chromosome', value: genResult.chromosome },
                      { label: 'Position', value: genResult.position.toLocaleString() },
                      { label: 'REF → ALT', value: `${genResult.ref} → ${genResult.alt}` },
                      { label: 'Total Reads (DP)', value: (genResult as any).total_reads || '—' },
                      { label: 'Alt Reads (AD)', value: (genResult as any).alt_reads || '—' },
                      { label: 'Qual Score', value: (genResult as any).qual || '—' },
                      { label: 'Confidence', value: `${genResult.confidence_pct.toFixed(2)}%` },
                      { label: 'Variant Read %', value: `${genResult.pct_variant_reads.toFixed(2)}%` },
                    ].map(({ label, value }) => (
                      <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.35rem 0', borderBottom: '1px solid var(--border-color)', fontSize: '0.8rem' }}>
                        <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{label}</span>
                        <span style={{ fontWeight: 700 }}>{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="input-label mb-3">CLASS PROBABILITIES</div>
                {Object.entries(genResult.class_probabilities).sort((a, b) => b[1] - a[1]).map(([label, prob], i) => (
                  <ProbBar key={label} label={label} pct={prob} color={i === 0 ? 'var(--primary)' : 'var(--text-tertiary)'} />
                ))}
              </div>
            </div>

            <div className="card" style={{ width: '300px' }}>
              <div className="card-header flex justify-between items-center" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
                <span className="input-label" style={{ margin: 0, textTransform: 'none' }}>{doctorDisplayName}</span>
                <button 
                  onClick={() => isEditingNotes ? handleSaveNotes() : setIsEditingNotes(true)}
                  disabled={savingNotes}
                  className="hide-on-print"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', color: isEditingNotes ? 'var(--primary)' : 'var(--text-secondary)' }}
                >
                  {savingNotes ? <Activity size={14} className="spin" /> : isEditingNotes ? <Save size={14} /> : <span>✎ Edit</span>}
                  <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{savingNotes ? 'Saving...' : isEditingNotes ? 'Save' : ''}</span>
                </button>
              </div>
              <div className="card-body">
                {isEditingNotes ? (
                  <>
                    <textarea
                      className="input-field hide-on-print"
                      style={{ width: '100%', minHeight: '120px', resize: 'vertical', fontSize: '0.875rem', lineHeight: 1.6 }}
                      value={notesText}
                      onChange={(e) => setNotesText(e.target.value)}
                      placeholder="Enter clinical notes..."
                    />
                    <div className="print-only-text" style={{ fontStyle: 'italic', color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
                      {notesText}
                    </div>
                  </>
                ) : (
                  <div style={{ fontStyle: 'italic', color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
                    {notesText}
                  </div>
                )}
                <div style={{ marginTop: '1.5rem', textAlign: 'right', fontStyle: 'normal', fontWeight: 600, fontSize: '0.75rem' }}>
                  NeuroSense AI · {new Date(result.timestamp).toLocaleDateString()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* All results history */}
        {state.results.length > 1 && (
          <div className="card mt-6 history-list-print-hide hide-on-print">
            <div className="card-header" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
              <span className="input-label" style={{ margin: 0 }}>PREVIOUS RESULTS ({state.results.length - 1} more)</span>
            </div>
            <div style={{ padding: 0 }}>
              {state.results.filter(r => r.id !== result.id).slice(0, 5).map(r => (
                <button key={r.id} onClick={() => navigate('/reports', { state: { resultId: r.id } })}
                  style={{ display: 'flex', width: '100%', padding: '0.875rem 1.5rem', background: 'none', border: 'none', borderBottom: '1px solid var(--border-color)', cursor: 'pointer', textAlign: 'left', alignItems: 'center', gap: '1rem' }}
                  onMouseOver={e => (e.currentTarget.style.backgroundColor = state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa')}
                  onMouseOut={e => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <span style={{ display: 'flex' }}>{r.type === 'alzheimers' ? <Brain size={20} /> : <Dna size={20} />}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{r.patientName}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {r.type === 'alzheimers' ? "Alzheimer's" : 'Genotype'} · {r.id} · {new Date(r.timestamp).toLocaleString()}
                    </div>
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent-blue)' }}>View →</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}