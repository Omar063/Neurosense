import { createContext, useContext, useReducer, useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { DB, BASE } from '../services/dbApi';
import type { DoctorOut, PatientRow, ResultRow } from '../services/dbApi';

// ─── Domain Types ─────────────────────────────────────────────────────────────
export type { DoctorOut };

export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  contact: string;
  email: string;
  registeredAt: string;  // ISO string
  doctorId?: string;
}

export interface AppNotification {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  patientId?: string;
  resultId?: string;
}

export interface AlzheimersResult {
  final_label: number;
  final_label_text: string;
  final_aggregated_probability: number;
  confidence_pct: number;
  per_modality_base_probs: Record<string, Record<string, number>>;
  per_modality_meta_prob: Record<string, number>;
  saved_files?: Record<string, string>;
        xai?: {
    audio?: {
      chart_b64_light: string;
      chart_b64_dark: string;
      similarity_pct: number;
      primary_driver: string;
      primary_driver_shap: number;
    };
    genetics?: {
      chart_b64_light: string;
      chart_b64_dark: string;
      similarity_pct: number;
      primary_driver: string;
      primary_driver_shap: number;
    };
    mri?: {
      chart_b64_light: string;
      chart_b64_dark: string;
      sim_ad_pct: number;
      sim_cn_pct: number;
      diff_label: string;
      diagnosis: string;
      confidence_pct: number;
    };
  };
  ai_narrative?: string;
}

export interface GenotypeResult {
  chromosome: string;
  position: number;
  ref: string;
  alt: string;
  pct_variant_reads: number;
  predicted_genotype: string;
  zygosity_label: string;
  zygosity_class: number;
  class_probabilities: Record<string, number>;
  confidence_pct: number;
}

export interface AnalysisResult {
  id: string;
  patientId: string;
  patientName: string;
  doctorId?: string;
  doctorName?: string;
  type: 'alzheimers' | 'genotype';
  timestamp: string;
  elapsed?: number;
  alzResult?: AlzheimersResult;
  genotypeResult?: GenotypeResult;
}

// ─── Helpers to map DB rows → frontend types ─────────────────────────────────
function rowToPatient(r: PatientRow): Patient {
  return {
    id:           r.id,
    name:         r.name,
    age:          r.age,
    gender:       r.gender as Patient['gender'],
    dob:          r.dob,
    contact:      r.contact,
    email:        r.email,
    registeredAt: r.registered_at,
    doctorId:     r.doctor_id ?? undefined,
  };
}

function rowToResult(r: ResultRow): AnalysisResult {
  const base: AnalysisResult = {
    id:          r.id,
    patientId:   r.patient_id ?? '',
    patientName: r.patient_name ?? '—',
    doctorId:    r.doctor_id ?? undefined,
    doctorName:  r.doctor_name ?? undefined,
    type:        r.type as AnalysisResult['type'],
    timestamp:   r.timestamp,
    elapsed:     r.elapsed_ms,
  };
  if (r.type === 'alzheimers') {
    base.alzResult = r.result_json as unknown as AlzheimersResult;
  } else {
    base.genotypeResult = r.result_json as unknown as GenotypeResult;
  }
  return base;
}

// ─── State ────────────────────────────────────────────────────────────────────
export type BgTaskStatus = 'loading' | 'done' | 'error';
export interface BgTask {
  id: string;
  label: string;
  status: BgTaskStatus;
}

interface AppState {
  currentDoctor: DoctorOut | null;
  patients:            Patient[];
  notifications:       AppNotification[];
  results:             AnalysisResult[];
  addPatientModalOpen: boolean;
  dbReady:             boolean;   // true once initial DB fetch is done
  isDarkMode:          boolean;
  bgTasks:             BgTask[];  // global loading states that persist across navigation
  deletionRequested:   boolean;   // Persist account deletion OTP state
  registrationStep:    'login' | 'register' | 'verify' | 'forgot' | 'reset';
  registrationEmail:   string;
  classificationSelectedPatientId: string;
  genotypeSelectedPatientId: string;
  classificationFiles: {
    mri:   { name: string; size: number } | null;
    audio: { name: string; size: number } | null;
    csv:   { name: string; size: number } | null;
  };
}

type AppAction =
  | { type: 'SET_DOCTOR';    payload: DoctorOut | null }
  | { type: 'SET_PATIENTS';  payload: Patient[] }
  | { type: 'ADD_PATIENT';   payload: Patient }
  | { type: 'DELETE_PATIENT'; payload: string }
  | { type: 'SET_RESULTS';   payload: AnalysisResult[] }
  | { type: 'ADD_RESULT';    payload: AnalysisResult }
  | { type: 'ADD_NOTIFICATION'; payload: AppNotification }
  | { type: 'MARK_READ';     payload: string }
  | { type: 'MARK_ALL_READ' }
  | { type: 'OPEN_ADD_PATIENT' }
  | { type: 'CLOSE_ADD_PATIENT' }
  | { type: 'SET_DB_READY' }
  | { type: 'TOGGLE_THEME' }
  | { type: 'SET_BG_TASK';   payload: BgTask }
  | { type: 'CLEAR_BG_TASK'; payload: string }
  | { type: 'SET_DELETION_REQUESTED'; payload: boolean }
  | { type: 'SET_REGISTRATION_STEP'; payload: { step: AppState['registrationStep']; email: string } }
  | { type: 'DELETE_RESULT'; payload: string }
  | { type: 'SET_CLASSIFICATION_PATIENT'; payload: string }
  | { type: 'SET_GENOTYPE_PATIENT'; payload: string }
  | { type: 'SET_CLASSIFICATION_FILES'; payload: AppState['classificationFiles'] };

const storedTheme = typeof window !== 'undefined' ? localStorage.getItem('theme') : null;
const initialDark = storedTheme ? storedTheme === 'dark' : true;

const initialState: AppState = {
  currentDoctor:       null,
  patients:            [],
  notifications:       [],
  results:             [],
  addPatientModalOpen: false,
  dbReady:             false,
  isDarkMode:          initialDark,
  bgTasks:             [],
  deletionRequested:   false,
  registrationStep:    'login',
  registrationEmail:   '',
  classificationSelectedPatientId: '',
  genotypeSelectedPatientId: '',
  classificationFiles: { mri: null, audio: null, csv: null },
};

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_DOCTOR':
      return { ...state, currentDoctor: action.payload };
    case 'SET_PATIENTS':
      return { ...state, patients: action.payload };
    case 'ADD_PATIENT':
      return { ...state, patients: [action.payload, ...state.patients], addPatientModalOpen: false };
    case 'DELETE_PATIENT':
      return { 
        ...state, 
        patients: state.patients.filter(p => p.id !== action.payload),
        results: state.results.filter(r => r.patientId !== action.payload)
      };
    case 'SET_RESULTS':
      return { ...state, results: action.payload };
    case 'ADD_RESULT':
      return { ...state, results: [action.payload, ...state.results] };
    case 'ADD_NOTIFICATION':
      return { ...state, notifications: [action.payload, ...state.notifications] };
    case 'MARK_READ':
      return { ...state, notifications: state.notifications.map(n => n.id === action.payload ? { ...n, read: true } : n) };
    case 'MARK_ALL_READ':
      return { ...state, notifications: state.notifications.map(n => ({ ...n, read: true })) };
    case 'OPEN_ADD_PATIENT':
      return { ...state, addPatientModalOpen: true };
    case 'CLOSE_ADD_PATIENT':
      return { ...state, addPatientModalOpen: false };
    case 'SET_DB_READY':
      return { ...state, dbReady: true };
    case 'TOGGLE_THEME':
      return { ...state, isDarkMode: !state.isDarkMode };
    case 'SET_BG_TASK': {
      const existing = state.bgTasks.find(t => t.id === action.payload.id);
      const updated = existing
        ? state.bgTasks.map(t => t.id === action.payload.id ? action.payload : t)
        : [...state.bgTasks, action.payload];
      return { ...state, bgTasks: updated };
    }
    case 'CLEAR_BG_TASK':
      return { ...state, bgTasks: state.bgTasks.filter(t => t.id !== action.payload) };
    case 'SET_DELETION_REQUESTED':
      return { ...state, deletionRequested: action.payload };
    case 'SET_REGISTRATION_STEP':
      return { ...state, registrationStep: action.payload.step, registrationEmail: action.payload.email };
    case 'DELETE_RESULT':
      return { ...state, results: state.results.filter(r => r.id !== action.payload) };
    case 'SET_CLASSIFICATION_PATIENT':
      return { ...state, classificationSelectedPatientId: action.payload };
    case 'SET_GENOTYPE_PATIENT':
      return { ...state, genotypeSelectedPatientId: action.payload };
    case 'SET_CLASSIFICATION_FILES':
      return { ...state, classificationFiles: action.payload };
    default:
      return state;
  }
}

// ─── Context ──────────────────────────────────────────────────────────────────
interface AppContextType {
  state: AppState;
  login: (email: string, password: string) => Promise<DoctorOut>;
  logout: () => void;
  setDoctor: (doctor: DoctorOut) => void;
  addPatient: (p: Omit<Patient, 'id' | 'registeredAt'>) => Promise<Patient>;
  deletePatient: (id: string) => Promise<void>;
  addResult: (r: Omit<AnalysisResult, 'id' | 'timestamp'>) => Promise<AnalysisResult>;
  deleteResult: (id: string) => Promise<void>;
  pushNotification: (n: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  openAddPatient: () => void;
  closeAddPatient: () => void;
  refreshFromDB: () => Promise<void>;
  toggleTheme: () => void;
  setClassificationPatient: (id: string) => void;
  setGenotypePatient: (id: string) => void;
  setClassificationFiles: (files: AppState['classificationFiles']) => void;
  clearClassificationFiles: () => void;
  setBgTaskLoading: (id: string, label: string) => void;
  clearBgTask: (id: string) => void;
  setDeletionRequested: (val: boolean) => void;
  setRegistrationStep: (step: AppState['registrationStep'], email?: string) => void;
}

const AppContext = createContext<AppContextType | null>(null);

const DOCTOR_KEY = 'neurosense_doctor';

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  // Tracks whether the startup session validation has finished.
  // We render nothing until this is true to prevent a flash of the dashboard.
  const [sessionValidated, setSessionValidated] = useState(false);

  // ── Restore + VALIDATE session from localStorage on every startup ──────────
  useEffect(() => {
    const stored = localStorage.getItem(DOCTOR_KEY);
    if (!stored) {
      // No stored session — go straight to login
      setSessionValidated(true);
      return;
    }

    let parsed: DoctorOut | null = null;
    try {
      parsed = JSON.parse(stored);
    } catch {
      // Corrupt JSON — wipe and go to login
      localStorage.removeItem(DOCTOR_KEY);
      setSessionValidated(true);
      return;
    }

    // Validate the stored doctor ID against the live backend.
    // We use the /auth/doctors list and check if the stored ID still exists.
    fetch(`${BASE}/auth/doctors`)
      .then(r => r.json())
      .then((doctors: DoctorOut[]) => {
        const stillExists = Array.isArray(doctors) && doctors.some(d => d.id === parsed!.id);
        if (stillExists) {
          // Session is valid — restore it
          dispatch({ type: 'SET_DOCTOR', payload: parsed! });
        } else {
          // Doctor no longer exists in DB — wipe stale session
          localStorage.removeItem(DOCTOR_KEY);
        }
      })
      .catch(() => {
        // Backend is unreachable — do NOT trust stale data, force fresh login
        localStorage.removeItem(DOCTOR_KEY);
      })
      .finally(() => {
        // Restore persistent UI states from localStorage
        const delReq = localStorage.getItem('neurosense_deletion_requested') === 'true';
        if (delReq) dispatch({ type: 'SET_DELETION_REQUESTED', payload: true });
        
        const regStep = localStorage.getItem('neurosense_registration_step') as AppState['registrationStep'];
        const regEmail = localStorage.getItem('neurosense_registration_email') || '';
        if (regStep && regStep !== 'login') {
          dispatch({ type: 'SET_REGISTRATION_STEP', payload: { step: regStep, email: regEmail } });
        }

        setSessionValidated(true);
      });
  }, []);

  // ── Apply theme to document ───────────────────────────────────────────────
  useEffect(() => {
    const theme = state.isDarkMode ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [state.isDarkMode]);

  // ── Fetch patients + results from DB whenever doctor changes ────────────────
  useEffect(() => {
    refreshFromDB();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.currentDoctor?.id]);

  const refreshFromDB = useCallback(async () => {
    try {
      const doctorId = state.currentDoctor?.id;
      if (!doctorId) {
        dispatch({ type: 'SET_PATIENTS', payload: [] });
        dispatch({ type: 'SET_RESULTS', payload: [] });
        dispatch({ type: 'SET_DB_READY' });
        return;
      }
      const [pRes, rRes] = await Promise.all([
        DB.patients.list(doctorId),
        DB.results.list({ doctor_id: doctorId, limit: 200 }),
      ]);
      dispatch({ type: 'SET_PATIENTS', payload: pRes.data.map(rowToPatient) });
      dispatch({ type: 'SET_RESULTS',  payload: rRes.data.map(rowToResult) });
    } catch {
      // Backend not ready yet — silently ignore, app still works with local state
    } finally {
      dispatch({ type: 'SET_DB_READY' });
    }
  }, [state.currentDoctor?.id]);

  // ── Auth ──────────────────────────────────────────────────────────────────
  const login = useCallback(async (email: string, password: string): Promise<DoctorOut> => {
    const res = await DB.auth.login(email, password);
    const doc = res.data;
    dispatch({ type: 'SET_DOCTOR', payload: doc });
    localStorage.setItem(DOCTOR_KEY, JSON.stringify(doc));
    return doc;
  }, []);

  const logout = useCallback(() => {
    dispatch({ type: 'SET_DOCTOR', payload: null });
    dispatch({ type: 'SET_PATIENTS', payload: [] });
    dispatch({ type: 'SET_RESULTS', payload: [] });
    dispatch({ type: 'SET_DELETION_REQUESTED', payload: false });
    localStorage.removeItem(DOCTOR_KEY);
    localStorage.removeItem('neurosense_deletion_requested');
  }, []);

  const setDoctor = useCallback((doctor: DoctorOut) => {
    dispatch({ type: 'SET_DOCTOR', payload: doctor });
    localStorage.setItem(DOCTOR_KEY, JSON.stringify(doctor));
  }, []);

  // ── Patients ──────────────────────────────────────────────────────────────
  const addPatient = useCallback(async (p: Omit<Patient, 'id' | 'registeredAt'>): Promise<Patient> => {
    const res = await DB.patients.create({
      name:      p.name,
      age:       p.age,
      gender:    p.gender,
      dob:       p.dob,
      contact:   p.contact,
      email:     p.email,
      doctor_id: state.currentDoctor?.id,
    });
    const patient = rowToPatient(res.data);
    dispatch({ type: 'ADD_PATIENT', payload: patient });
    return patient;
  }, [state.currentDoctor?.id]);

  const deletePatient = useCallback(async (id: string): Promise<void> => {
    await DB.patients.delete(id);
    dispatch({ type: 'DELETE_PATIENT', payload: id });
  }, []);

  // ── Results ───────────────────────────────────────────────────────────────
  const addResult = useCallback(async (r: Omit<AnalysisResult, 'id' | 'timestamp'>): Promise<AnalysisResult> => {
    let savedFilesStr: string | undefined = undefined;
    if (r.alzResult && (r.alzResult as any).saved_files) {
      const files = (r.alzResult as any).saved_files;
      if (Object.keys(files).length > 0) savedFilesStr = JSON.stringify(files);
    }
    
    const payload = {
      patient_id: r.patientId || undefined,
      doctor_id:  state.currentDoctor?.id,
      type:       r.type,
      elapsed_ms: r.elapsed,
      result_json: (r.alzResult ?? r.genotypeResult ?? {}) as Record<string, unknown>,
      media_file_path: savedFilesStr,
    };
    const res = await DB.results.save(payload);
    const result = rowToResult(res.data);
    // Patch in the patientName since the DB row may not always join it
    result.patientName = r.patientName || result.patientName;
    dispatch({ type: 'ADD_RESULT', payload: result });
    return result;
  }, [state.currentDoctor?.id]);

  const deleteResult = useCallback(async (id: string) => {
    await DB.results.delete(id);
    dispatch({ type: 'DELETE_RESULT', payload: id });
  }, []);

  // ── Notifications (client-side only, ephemeral) ───────────────────────────
  const pushNotification = useCallback((n: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) => {
    dispatch({
      type: 'ADD_NOTIFICATION',
      payload: { ...n, id: `N-${Date.now()}`, timestamp: new Date().toISOString(), read: false },
    });
  }, []);

  const markRead    = useCallback((id: string) => dispatch({ type: 'MARK_READ', payload: id }), []);
  const markAllRead = useCallback(() => dispatch({ type: 'MARK_ALL_READ' }), []);
  const openAddPatient  = useCallback(() => dispatch({ type: 'OPEN_ADD_PATIENT' }), []);
  const closeAddPatient = useCallback(() => dispatch({ type: 'CLOSE_ADD_PATIENT' }), []);
  const toggleTheme = useCallback(() => dispatch({ type: 'TOGGLE_THEME' }), []);

  // ── Global background task tracking (persists across navigation) ─────────
  const setBgTaskLoading = useCallback((id: string, label: string) => {
    dispatch({ type: 'SET_BG_TASK', payload: { id, label, status: 'loading' } });
  }, []);
  const clearBgTask = useCallback((id: string) => {
    dispatch({ type: 'CLEAR_BG_TASK', payload: id });
  }, []);

  const setDeletionRequested = useCallback((val: boolean) => {
    dispatch({ type: 'SET_DELETION_REQUESTED', payload: val });
    localStorage.setItem('neurosense_deletion_requested', val.toString());
  }, []);

  const setRegistrationStep = useCallback((step: AppState['registrationStep'], email: string = '') => {
    dispatch({ type: 'SET_REGISTRATION_STEP', payload: { step, email } });
    localStorage.setItem('neurosense_registration_step', step);
    localStorage.setItem('neurosense_registration_email', email);
  }, []);

  // Block rendering until the startup session check finishes.
  // This prevents the dashboard from flashing before the redirect to /login.
  if (!sessionValidated) return null;

  return (
    <AppContext.Provider value={{
      state, login, logout, setDoctor,
      addPatient, deletePatient, addResult, deleteResult, pushNotification,
      markRead, markAllRead,
      openAddPatient, closeAddPatient,
      refreshFromDB, toggleTheme,
      setClassificationPatient: (id: string) => dispatch({ type: 'SET_CLASSIFICATION_PATIENT', payload: id }),
      setGenotypePatient: (id: string) => dispatch({ type: 'SET_GENOTYPE_PATIENT', payload: id }),
      setClassificationFiles: (files) => dispatch({ type: 'SET_CLASSIFICATION_FILES', payload: files }),
      clearClassificationFiles: () => dispatch({ type: 'SET_CLASSIFICATION_FILES', payload: { mri: null, audio: null, csv: null } }),
      setBgTaskLoading, clearBgTask,
      setDeletionRequested, setRegistrationStep,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
