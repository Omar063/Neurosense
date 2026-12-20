import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, FileAudio, Database, X, CheckCircle, Loader2, AlertCircle, Download, Info, UserCheck, ChevronDown, Mic, Square } from 'lucide-react';
import { BackendAPI } from '../services/api';
import { useApp } from '../context/AppContext';
import axios from 'axios';
import { BASE } from '../services/dbApi';

const REQUIRED_COLS_FALLBACK = [
  'rs60721162','rs139651162','rs11883282','rs113743551','rs112699113','rs2240150',
  'rs529968593','rs149023827','rs560826137','rs187765742','rs141287621','rs34437922',
  'rs562207017','rs147468361','rs762529837','rs187953282','rs11666893','rs59355124',
  'rs144052015','rs34262471','rs148455006','rs886054502','rs12460853','rs111889500',
  'rs116186737','rs1275524670','rs73049721','rs8105397','rs536777585','rs147676256',
  'rs76310122','rs150869103','AGE','APOE4'
];

interface FileValidation { valid: boolean; error?: string; }

function validateGeneticsCSV(content: string, cols: string[]): FileValidation {
  const lines = content.trim().split('\n');
  if (lines.length < 2) return { valid: false, error: 'CSV must have a header row and at least one data row.' };
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const missing = cols.filter(c => !headers.includes(c));
  if (missing.length > 0) return { valid: false, error: `Missing ${missing.length} column(s): ${missing.slice(0,5).join(', ')}${missing.length > 5 ? ` … and ${missing.length-5} more` : ''}.` };
  const row = lines[1].split(',');
  for (const snp of cols.filter(c => c.startsWith('rs'))) {
    const val = parseInt(row[headers.indexOf(snp)]?.trim());
    if (![0,1,2].includes(val)) return { valid: false, error: `SNP "${snp}" has invalid value (expected 0, 1, or 2).` };
  }
  return { valid: true };
}

function audioBufferToWav(buffer: AudioBuffer) {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  
  const result = new Float32Array(buffer.length * numChannels);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < buffer.length; i++) {
      result[i * numChannels + channel] = channelData[i];
    }
  }

  const dataLength = result.length * (bitDepth / 8);
  const bufferLength = 44 + dataLength;
  const arrayBuffer = new ArrayBuffer(bufferLength);
  const view = new DataView(arrayBuffer);

  const writeString = (view: DataView, offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * (bitDepth / 8), true);
  view.setUint16(32, numChannels * (bitDepth / 8), true);
  view.setUint16(34, bitDepth, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < result.length; i++, offset += 2) {
    let s = Math.max(-1, Math.min(1, result[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
  }

  return new Blob([view], { type: 'audio/wav' });
}

function DropZone({ label, badge, icon: Icon, accept, acceptLabel, file, displayMeta, validation, onFile, onClear, locked }: {
  label: string; badge: string; icon: React.ElementType; accept: string; acceptLabel: string;
  file: File | null;
  displayMeta?: { name: string; size: number } | null; // fallback when File object is gone
  validation: FileValidation | null;
  onFile: (f: File) => void;
  onClear: () => void;
  locked?: boolean; // true when inference is in-flight and files can't be changed
}) {
  const { state } = useApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = useCallback((f: File) => {
    const ext = '.' + f.name.split('.').pop()?.toLowerCase();
    if (!accept.split(',').map(e => e.trim()).includes(ext)) {
      alert(`Invalid file type. Only ${acceptLabel} accepted.`); return;
    }
    if (label.toLowerCase().includes('audio') && f.size > 20 * 1024 * 1024) {
      alert('Audio file size exceeds the 20MB limit.'); return;
    }
    onFile(f);
  }, [accept, acceptLabel, onFile, label]);

  // Use real File if available, fall back to displayMeta for restored view
  const display = file ? { name: file.name, size: file.size } : displayMeta ?? null;
  const isValid = validation?.valid;
  const border = validation?.valid === false ? '#fca5a5' : display && isValid ? 'var(--accent-blue)' : dragging ? 'var(--accent-blue)' : 'var(--border-color)';
  const bg = state.isDarkMode
    ? (validation?.valid === false ? 'rgba(239, 68, 68, 0.1)' : display && isValid ? 'rgba(59, 130, 246, 0.1)' : dragging ? 'rgba(59, 130, 246, 0.1)' : 'rgba(255,255,255,0.03)')
    : (validation?.valid === false ? '#fff5f5' : display && isValid ? '#eff6ff' : dragging ? '#eff6ff' : '#fafafa');

  return (
    <div>
      <div className="flex justify-between items-center mb-3">
        <div className="flex items-center gap-2 font-bold" style={{ fontSize: '0.875rem' }}><Icon size={16} /> {label}</div>
        <span className="badge" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.1)' : '#e5e7eb', fontSize: '0.7rem' }}>{badge}</span>
      </div>
      {display ? (
        <div style={{ border: `2px solid ${border}`, borderRadius: '8px', padding: '0.875rem 1rem', backgroundColor: bg }}>
          <div className="flex justify-between items-center">
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.8rem', color: validation?.valid === false ? '#b91c1c' : 'var(--accent-blue)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                {validation?.valid === false ? <AlertCircle size={13} /> : <CheckCircle size={13} />} {display.name}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{(display.size / 1024).toFixed(1)} KB</div>
              {locked && !file && <div style={{ fontSize: '0.65rem', color: 'var(--text-tertiary)', marginTop: '2px' }}>Inference in progress — cannot change file</div>}
            </div>
            {!locked && <button onClick={onClear} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}><X size={16} /></button>}
          </div>
          {validation?.error && <div style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: state.isDarkMode ? '#f87171' : '#b91c1c', backgroundColor: state.isDarkMode ? 'rgba(239, 68, 68, 0.1)' : '#fee2e2', padding: '0.4rem 0.6rem', borderRadius: '4px' }}>{validation.error}</div>}
        </div>
      ) : (
        <div onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
          onDrop={e => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
          onClick={() => inputRef.current?.click()}
          style={{ border: `2px dashed ${border}`, borderRadius: '8px', padding: '1.5rem 1rem', textAlign: 'center', backgroundColor: bg, cursor: 'pointer', transition: 'all 0.2s' }}>
          <UploadCloud size={20} style={{ color: 'var(--text-tertiary)', marginBottom: '0.4rem' }} />
          <div style={{ fontWeight: 600, fontSize: '0.8rem', marginBottom: '0.2rem' }}>Drag & drop or click to browse</div>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{acceptLabel}</div>
        </div>
      )}
      <input ref={inputRef} type="file" accept={accept} style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }} />
    </div>
  );
}

export default function Classification() {
  const navigate = useNavigate();
  const { state, addResult, pushNotification, setClassificationPatient, setClassificationFiles, clearClassificationFiles, setBgTaskLoading, clearBgTask } = useApp();

  const selectedPatientId = state.classificationSelectedPatientId;
  const setSelectedPatientId = setClassificationPatient;
  const persistedFiles = state.classificationFiles;

  const isLoadingTask = state.bgTasks.some(t => t.id === 'alz-classification' && t.status === 'loading');
  const [requiredCols, setRequiredCols] = useState(REQUIRED_COLS_FALLBACK);
  const [mriFile, setMriFile] = useState<File | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [mriVal, setMriVal] = useState<FileValidation | null>(null);
  const [audioVal, setAudioVal] = useState<FileValidation | null>(null);
  const [csvVal, setCsvVal] = useState<FileValidation | null>(null);
  const [internalLoading, setInternalLoading] = useState(false);
  const loading = isLoadingTask || internalLoading;
  const [error, setError] = useState<string | null>(null);

  // When in-flight and remounting: restore visual state from persisted metadata
  // (actual File objects are gone but we show what was uploaded)
  const displayMri   = mriFile   ? { name: mriFile.name,   size: mriFile.size   } : (isLoadingTask ? persistedFiles.mri   : null);
  const displayAudio = audioFile ? { name: audioFile.name, size: audioFile.size } : (isLoadingTask ? persistedFiles.audio : null);
  const displayCsv   = csvFile   ? { name: csvFile.name,   size: csvFile.size   } : (isLoadingTask ? persistedFiles.csv   : null);

  useEffect(() => {
    axios.get(`${BASE}/genetics/features`)
      .then(r => { if (r.data?.features) setRequiredCols(r.data.features); })
      .catch(() => {});
  }, []);

  const handleCsv = (f: File) => {
    setCsvFile(f);
    setClassificationFiles({ ...persistedFiles, csv: { name: f.name, size: f.size } });
    const reader = new FileReader();
    reader.onload = e => setCsvVal(validateGeneticsCSV(e.target?.result as string, requiredCols));
    reader.readAsText(f);
  };

  const selectedPatient = state.patients.find(p => p.id === selectedPatientId);
  
  const hasInvalidCsv = csvVal?.valid === false;

  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [micPermission, setMicPermission] = useState<'unknown'|'denied'|'granted'>('unknown');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const startRecording = async () => {
    setError(null);
    try {
      // Check if getUserMedia is available at all (requires HTTPS or localhost)
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const isHttp = window.location.protocol === 'http:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1';
        if (isHttp) {
          setError('Microphone access requires a secure connection (HTTPS). Please ask your administrator to enable HTTPS on this server, or use localhost for development.');
        } else {
          setError('Your browser does not support microphone access. Please use a modern browser like Chrome or Firefox.');
        }
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicPermission('granted');
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        try {
          const rawBlob = new Blob(audioChunksRef.current);
          const arrayBuffer = await rawBlob.arrayBuffer();
          const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

          if (audioBuffer.duration < 45) {
            setError('Recording too short. Minimum length is 45 seconds.');
            return;
          }
          if (audioBuffer.duration > 180) {
            setError('Recording too long. Maximum length is 180 seconds.');
            return;
          }

          const wavBlob = audioBufferToWav(audioBuffer);
          const file = new File([wavBlob], 'recording.wav', { type: 'audio/wav' });
          setAudioFile(file);
          setAudioVal({ valid: true });
        } catch (err) {
          setError('Failed to process audio recording.');
        } finally {
          stream.getTracks().forEach(track => track.stop());
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = window.setInterval(() => setRecordingTime(p => p + 1), 1000);
    } catch (err: any) {
      setMicPermission('denied');
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError(
          'Microphone access was denied. To fix this: click the 🔒 lock icon in your browser\'s address bar → Site Settings → Microphone → Allow. Then refresh this page.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setError('No microphone detected. Please plug in a microphone and try again.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setError('Your microphone is already in use by another application. Please close other apps using the microphone and try again.');
      } else {
        setError(`Microphone error: ${err?.message || 'Unknown error'}. Ensure your browser has microphone permission and try again.`);
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleSubmit = async () => {
    if (!selectedPatientId) { setError('Please select a patient before running classification.'); return; }
    if (!mriFile && !audioFile) { 
      setError('You must upload either an MRI Scan or Speech Audio. Genetics alone is insufficient.'); 
      return; 
    }
    if (hasInvalidCsv) { setError('Fix the CSV validation errors before submitting.'); return; }

    setInternalLoading(true);
    setBgTaskLoading('alz-classification', `Running classification for ${selectedPatient?.name || 'patient'}...`);
    // Persist file metadata to context so the page can restore state if navigated away
    setClassificationFiles({
      mri:   mriFile   ? { name: mriFile.name,   size: mriFile.size   } : null,
      audio: audioFile ? { name: audioFile.name, size: audioFile.size } : null,
      csv:   csvFile   ? { name: csvFile.name,   size: csvFile.size   } : null,
    });
    setError(null);
    const t0 = performance.now();

    try {
      const formData = new FormData();
      if (mriFile)   formData.append('mri_image',    mriFile);
      if (audioFile) formData.append('audio_file',   audioFile);
      if (csvFile)   formData.append('genetics_csv', csvFile);
      if (selectedPatientId) formData.append('patient_id', selectedPatientId);

      const resp = await BackendAPI.runAlzheimersClassification(formData);
      const elapsed = Math.round(performance.now() - t0);
      const alzResult = resp.data;

      const saved = await addResult({
        patientId: selectedPatientId,
        patientName: selectedPatient!.name,
        type: 'alzheimers',
        elapsed,
        alzResult,
      });

      pushNotification({
        type: alzResult.final_label === 1 ? 'warning' : 'success',
        title: "Alzheimer's Classification Complete",
        message: `${selectedPatient!.name}: ${alzResult.final_label_text} (${alzResult.confidence_pct.toFixed(1)}% confidence)`,
        patientId: selectedPatientId,
        resultId: saved.id,
      });

      navigate('/reports', { state: { resultId: saved.id } });
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Inference failed. Ensure the backend is running on port 8000.');
    } finally {
      setInternalLoading(false);
      clearBgTask('alz-classification');
      clearClassificationFiles(); // clear persisted files after inference ends
    }
  };

  return (
    <div style={{ width: '100%' }}>
      <div className="flex justify-between items-end mb-6">
        <div>
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem', fontWeight: 700 }}>Multi-Modal Input Analysis</h1>
          <p className="text-muted">Upload patient data for AI-assisted Alzheimer's classification.</p>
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
                <select className="input-field" value={selectedPatientId} onChange={e => setSelectedPatientId(e.target.value)}
                  style={{ appearance: 'none', paddingRight: '2rem' }}>
                  <option value="">— Choose a patient —</option>
                  {state.patients.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.id}) · {p.age} yrs</option>
                  ))}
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
          <AlertCircle size={20} color="#92400e" style={{ flexShrink: 0 }} />
          <div>
            <strong>
              {state.patients.length === 0
                ? 'No patients registered yet.'
                : 'No patient selected.'}
            </strong>{' '}
            {state.patients.length === 0
              ? <span>Use the <strong>"Add New Patient"</strong> button in the sidebar to register a patient before running an analysis.</span>
              : <span>Select a patient from the dropdown above. All uploads are disabled until a patient is linked to this analysis.</span>
            }
          </div>
        </div>
      )}

      {/* Main content — pointer-events disabled when no patient */}
      <div style={{ opacity: selectedPatientId ? 1 : 0.45, pointerEvents: selectedPatientId ? 'auto' : 'none', transition: 'opacity 0.2s' }}>
        <div style={{
          backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.03)' : '#f8fafc',
          border: state.isDarkMode ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid #cbd5e1',
          borderRadius: '8px',
          padding: '1rem 1.25rem',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.75rem'
        }}>
          <Info size={20} color="#3b82f6" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '0.25rem', fontSize: '0.9rem' }}>Upload Requirements</div>
            <p style={{ color: state.isDarkMode ? '#94a3b8' : '#475569', fontSize: '0.85rem', margin: 0, lineHeight: 1.5 }}>
              An <strong>MRI Scan</strong> or <strong>Speech Audio</strong> is strictly required for classification. 
              Genetic SNP Data is optional, but if provided, it must be accompanied by either an MRI or an Audio file.
            </p>
          </div>
        </div>
        
      <div className="flex gap-6">
        <div className="flex-col gap-6 flex-1">
          <div className="flex gap-4">
            <div className="card flex-1">
              <div className="card-body">
                <DropZone label="MRI Scan" badge="Required*" icon={UploadCloud} accept=".png,.jpg,.jpeg" acceptLabel="PNG, JPG, JPEG only"
                  file={mriFile} displayMeta={displayMri} validation={mriFile ? mriVal : (displayMri ? { valid: true } : null)}
                  locked={isLoadingTask && !mriFile}
                  onFile={f => { setMriFile(f); setMriVal({ valid: true }); setClassificationFiles({ ...persistedFiles, mri: { name: f.name, size: f.size } }); }}
                  onClear={() => { setMriFile(null); setMriVal(null); setClassificationFiles({ ...persistedFiles, mri: null }); }} />
              </div>
            </div>
            <div className="flex-col gap-4 flex-1">
              <div className="card">
                <div className="card-body">
                  <DropZone label="Speech Audio" badge="Required*" icon={FileAudio} accept=".wav" acceptLabel=".wav only"
                    file={audioFile} displayMeta={displayAudio} validation={audioFile ? audioVal : (displayAudio ? { valid: true } : null)}
                    locked={isLoadingTask && !audioFile}
                    onFile={f => { setAudioFile(f); setAudioVal({ valid: true }); setClassificationFiles({ ...persistedFiles, audio: { name: f.name, size: f.size } }); }}
                    onClear={() => { setAudioFile(null); setAudioVal(null); setClassificationFiles({ ...persistedFiles, audio: null }); }} />
                  
                  {!displayAudio && (
                    <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem', borderTop: '1px dashed var(--border-color)', paddingTop: '0.75rem' }}>
                      {isRecording ? (
                        <>
                          <div style={{ color: 'var(--accent-red)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', animation: 'pulse 2s infinite' }}>
                            <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: 'var(--accent-red)' }} />
                            {formatTime(recordingTime)}
                          </div>
                          <button type="button" className="btn btn-secondary flex items-center gap-2" onClick={stopRecording} style={{ padding: '0.4rem 1rem', fontSize: '0.8rem', color: 'var(--accent-red)', borderColor: 'var(--accent-red)' }}>
                            <Square size={14} fill="currentColor" /> Stop Recording
                          </button>
                        </>
                      ) : (
                        <button type="button" className="btn btn-secondary flex items-center gap-2" onClick={startRecording}
                          style={{ padding: '0.4rem 1rem', fontSize: '0.8rem', borderColor: micPermission === 'denied' ? 'var(--accent-red)' : undefined, color: micPermission === 'denied' ? 'var(--accent-red)' : undefined }}>
                          <Mic size={14} /> {micPermission === 'denied' ? 'Mic Blocked — Click for Help' : 'Record Audio Instead'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="card">
                <div className="card-body">
                <DropZone label="Genetic SNP Data" badge="Optional" icon={Database} accept=".csv" acceptLabel=".csv — must match model format"
                    file={csvFile} displayMeta={displayCsv} validation={csvFile ? csvVal : (displayCsv ? { valid: true } : null)}
                    locked={isLoadingTask && !csvFile}
                    onFile={handleCsv}
                    onClear={() => { setCsvFile(null); setCsvVal(null); setClassificationFiles({ ...persistedFiles, csv: null }); }} />
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-body">
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>⚙ Model Configuration</h3>
              <div className="flex gap-6 mb-6">
                <div className="input-group flex-1">
                  <label className="input-label">CLASSIFICATION TARGET</label>
                  <select className="input-field"><option>Binary (Alzheimer's / Control)</option></select>
                </div>
                <div className="input-group flex-1">
                  <label className="input-label">FUSION STRATEGY</label>
                  <select className="input-field"><option>Late Fusion (Meta-Learner)</option></select>
                </div>
              </div>
              {error && (
                <div style={{ backgroundColor: state.isDarkMode ? 'rgba(239, 68, 68, 0.1)' : '#fee2e2', border: state.isDarkMode ? '1px solid rgba(239, 68, 68, 0.2)' : '1px solid #fecaca', borderRadius: '6px', padding: '0.75rem 1rem', marginBottom: '1rem', color: state.isDarkMode ? '#f87171' : '#b91c1c', fontSize: '0.875rem', display: 'flex', gap: '0.5rem' }}>
                  <X size={16} style={{ flexShrink: 0 }} /> {error}
                </div>
              )}
              <div className="flex justify-end">
                <button className="btn btn-primary" style={{ padding: '0.75rem 2rem', opacity: (loading || hasInvalidCsv) ? 0.65 : 1 }}
                  onClick={handleSubmit} disabled={loading || hasInvalidCsv === true}>
                  {loading ? <><Loader2 size={16} style={{ marginRight: '0.5rem', animation: 'spin 1s linear infinite' }} />Running…</> : 'Start Classification'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Requirements sidebar */}
        <div style={{ width: '300px' }} className="flex-col gap-4 mobile-panel">
          <div className="card">
            <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, fontSize: '0.9rem', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
              <Info size={16} /> Data Requirements
            </div>
            <div style={{ padding: '1.25rem', fontSize: '0.8rem', lineHeight: 1.6 }}>
              <div style={{ marginBottom: '1rem' }}>
                <div style={{ fontWeight: 700, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><UploadCloud size={13} /> MRI SCANS</div>
                <ul style={{ paddingLeft: '1.1rem', color: 'var(--text-secondary)', margin: 0 }}>
                  <li>T1-weighted structural MRI</li><li>PNG, JPG, JPEG only</li><li>Other formats rejected</li>
                </ul>
              </div>
              <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '0.75rem 0' }} />
              <div style={{ marginBottom: '1rem' }}>
                <div style={{ fontWeight: 700, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><FileAudio size={13} /> AUDIO</div>
                <ul style={{ paddingLeft: '1.1rem', color: 'var(--text-secondary)', margin: 0 }}>
                  <li>Cookie Theft description task</li><li><strong>.wav only</strong> (enforced)</li><li>Min 45s, max 180s · Max 20MB</li>
                </ul>
              </div>
              <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '0.75rem 0' }} />
              <div>
                <div style={{ fontWeight: 700, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Database size={13} /> GENETIC SNP DATA</div>
                <ul style={{ paddingLeft: '1.1rem', color: 'var(--text-secondary)', margin: '0 0 0.75rem 0' }}>
                  <li><strong>.csv only</strong> · 34 columns total</li>
                  <li>32 SNPs: <strong>0</strong> = Homo(Ref), <strong>1</strong> = Hetero, <strong>2</strong> = Homo(Alt)</li>
                  <li><strong>AGE</strong> — numeric</li>
                  <li><strong>APOE4</strong> — <strong>0</strong> = No E4, <strong>1</strong> = One E4 copy, <strong>2</strong> = Two E4 copies</li>
                </ul>
                <div style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.05)' : '#f1f5f9', border: state.isDarkMode ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid #cbd5e1', borderRadius: '6px', padding: '0.6rem 0.75rem', marginBottom: '0.75rem' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.7rem', color: 'var(--text-secondary)', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Required SNP IDs ({requiredCols.filter(c => c.startsWith('rs')).length})</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px' }}>
                    {requiredCols.filter(c => c.startsWith('rs')).map(snp => (
                      <span key={snp} style={{ fontSize: '0.62rem', backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.1)' : '#e2e8f0', color: state.isDarkMode ? '#94a3b8' : '#475569', padding: '1px 5px', borderRadius: '3px', fontFamily: 'monospace' }}>{snp}</span>
                    ))}
                  </div>
                  <div style={{ marginTop: '0.5rem', fontSize: '0.65rem', color: 'var(--text-tertiary)' }}>
                    + AGE (numeric) + APOE4: 0 = No E4 · 1 = One E4 copy · 2 = Two E4 copies
                  </div>
                </div>
                <a href="/sample_genetics_input.csv" download="sample_genetics_input.csv"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '0.6rem', borderRadius: '6px', textDecoration: 'none', backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#eff6ff', border: state.isDarkMode ? '1px solid rgba(59, 130, 246, 0.2)' : '1px solid #bfdbfe', color: 'var(--accent-blue)', fontWeight: 700, fontSize: '0.8rem' }}>
                  <Download size={14} /> Download Sample CSV
                </a>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-body flex justify-between items-center" style={{ padding: '1rem 1.5rem' }}>
              <div className="flex items-center gap-2 text-small">
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: loading ? '#f59e0b' : 'var(--accent-green)', animation: loading ? 'pulse 1s infinite' : 'none' }} />
                Compute Cluster
              </div>
              <span className="text-small text-muted">{loading ? 'Processing…' : 'Idle / Ready'}</span>
            </div>
          </div>
        </div>
      </div>

      </div> {/* end opacity wrapper */}

      <style>{`
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
      `}</style>
    </div>
  );
}
