import { Eye, EyeOff, LogIn, ShieldAlert, Activity, UserPlus, Loader2, Brain, Dna, Sun, Moon, CheckCircle } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { DB, BASE } from '../services/dbApi';

import { NeuralNetworkCanvas } from '../components/NeuralNetworkCanvas';

const MesmerizingVisual = () => {
  const { state } = useApp();
  const isDarkMode = state.isDarkMode;
  const [activeSlide, setActiveSlide] = useState(0);

  const slides = [
    {
      title: "Early Alzheimer's Detection",
      desc: "Identify early-stage cognitive decline with a high-accuracy multimodal approach, combining brain scans, speech patterns, and genetic risk factors.",
      labels: [
        { text: "Precision Diagnostics", icon: <Brain size={14} color="#60a5fa" />, pos: { top: '-40px', left: '-120px' } },
        { text: "High-Confidence Results", icon: <Activity size={14} color="#34d399" />, pos: { bottom: '-40px', right: '-120px' } },
        { text: "92% Diagnostic Accuracy", icon: <ShieldAlert size={14} color="#a78bfa" />, pos: { top: '80px', right: '-160px' } }
      ]
    },
    {
      title: "Genetic Risk Assessment",
      desc: "Predict patient susceptibility through advanced genomic analysis, providing a clear window into potential hereditary risk factors.",
      labels: [
        { text: "Hereditary Tracking", icon: <Dna size={14} color="#a78bfa" />, pos: { top: '-20px', left: '-140px' } },
        { text: "Susceptibility Mapping", icon: <Activity size={14} color="#f59e0b" />, pos: { bottom: '-20px', left: '-120px' } },
        { text: "Risk Profiling", icon: <Brain size={14} color="#60a5fa" />, pos: { top: '60px', right: '-140px' } }
      ]
    },
    {
      title: "Speech & Vocal Bio-Markers",
      desc: "Detect microscopic vocal tremors and speech pattern changes that often appear years before physical symptoms manifest.",
      labels: [
        { text: "Non-Invasive Screening", icon: <Activity size={14} color="#34d399" />, pos: { top: '-40px', right: '-100px' } },
        { text: "Subtle Symptom Tracking", icon: <Activity size={14} color="#34d399" />, pos: { bottom: '-50px', left: '-100px' } },
        { text: "Acoustic Analysis", icon: <ShieldAlert size={14} color="#f87171" />, pos: { top: '40px', left: '-160px' } }
      ]
    },
    {
      title: "Comprehensive Patient Insights",
      desc: "Access unified clinical reports that integrate multiple diagnostic streams into a single, actionable patient overview.",
      labels: [
        { text: "Actionable Reports", icon: <ShieldAlert size={14} color="#f87171" />, pos: { top: '-40px', left: '-120px' } },
        { text: "Secure Clinical Records", icon: <ShieldAlert size={14} color="#f87171" />, pos: { bottom: '-40px', right: '-120px' } },
        { text: "Centralized Diagnostics", icon: <UserPlus size={14} color="#10b981" />, pos: { top: '80px', left: '-140px' } }
      ]
    }
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveSlide(s => (s + 1) % slides.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [slides.length]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: '#020617', overflow: 'hidden' }}>
      
      {/* Immersive Atmospheric Background */}
      <div style={{ position: 'absolute', width: '200%', height: '200%', background: 'radial-gradient(circle at 50% 50%, rgba(59, 130, 246, 0.1) 0%, rgba(139, 92, 246, 0.05) 30%, rgba(2, 6, 23, 1) 70%)', animation: 'pulse 12s ease-in-out infinite alternate' }} />
      
      {/* Drifting Genomic Sequences (Matrix-style but subtle) */}
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0.03, pointerEvents: 'none', userSelect: 'none', fontFamily: 'monospace', fontSize: '10px', color: isDarkMode ? '#60a5fa' : '#fff', overflow: 'hidden' }}>
        {Array.from({ length: 20 }).map((_, i) => (
          <div key={i} style={{ position: 'absolute', top: `${i * 5}%`, left: '-100%', animation: `drift ${20 + i * 5}s linear infinite`, animationDelay: `-${i * 2}s`, whiteSpace: 'nowrap' }}>
            GATTACAGATTACAGATTACAGATTACAGATTACAGATTACAGATTACAGATTACAGATTACAGATTACAGATTACAGATTACAGATTACAGATTACAGATTACAGATTACA
          </div>
        ))}
      </div>

      <NeuralNetworkCanvas />

      {/* Central Hologram Core */}
      <div style={{ position: 'relative', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: '-120px' }}>
        
        {/* Glow Spheres */}
        <div style={{ position: 'absolute', width: '300px', height: '300px', background: 'radial-gradient(circle, rgba(59, 130, 246, 0.3) 0%, transparent 70%)', filter: 'blur(40px)', animation: 'pulse 4s ease-in-out infinite alternate' }} />
        
        {/* Intricate Orbital Structure */}
        <div style={{ position: 'absolute', width: '480px', height: '480px', borderRadius: '50%', border: '1px solid rgba(59, 130, 246, 0.1)', animation: 'spin-slow 40s linear infinite' }} />
        <div style={{ position: 'absolute', width: '420px', height: '420px', borderRadius: '50%', border: '1px dashed rgba(139, 92, 246, 0.2)', animation: 'spin-reverse-fast 25s linear infinite' }} />
        <div style={{ position: 'absolute', width: '320px', height: '320px', borderRadius: '50%', border: '2px solid rgba(59, 130, 246, 0.1)', borderLeftColor: 'rgba(59, 130, 246, 0.5)', animation: 'spin-slow 15s linear infinite' }} />
        
        {/* Core Glowing Brain */}
        <div style={{ 
          width: '200px', height: '200px', borderRadius: '50%', 
          background: 'rgba(15, 23, 42, 0.6)', 
          boxShadow: '0 0 60px rgba(59, 130, 246, 0.4), inset 0 0 30px rgba(59, 130, 246, 0.2)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,255,255,0.1)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          animation: 'float 4s ease-in-out infinite',
          position: 'relative', overflow: 'hidden'
        }}>
           <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '3px', background: 'linear-gradient(90deg, transparent, rgba(96, 165, 250, 0.8), transparent)', boxShadow: '0 0 15px rgba(96, 165, 250, 1)', animation: 'scanline 4s linear infinite' }} />
           <Brain size={90} color="#60a5fa" style={{ filter: 'drop-shadow(0 0 15px rgba(96, 165, 250, 0.8))', position: 'relative', zIndex: 2 }} />
        </div>

        {/* Dynamic Floating Data Labels */}
        {slides.map((slide, slideIdx) => (
          <div key={`labels-${slideIdx}`}>
            {slide.labels.map((label, idx) => (
              <div key={idx} className="floating-label" style={{ 
                ...label.pos, 
                animationDelay: `${idx * 0.5}s`,
                opacity: activeSlide === slideIdx ? 1 : 0,
                transform: activeSlide === slideIdx ? 'translateY(0) scale(1)' : 'translateY(10px) scale(0.9)',
                transition: 'all 1s cubic-bezier(0.34, 1.56, 0.64, 1)',
                pointerEvents: 'none'
              }}>
                <div style={{ padding: '6px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)', display: 'flex' }}>{label.icon}</div>
                <span style={{ fontWeight: 700, letterSpacing: '0.02em' }}>{label.text}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      
      {/* Title & Info Section */}
      <div style={{ position: 'absolute', bottom: '8%', zIndex: 20, width: '80%', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <div style={{ position: 'relative', width: '100%', height: '180px' }}>
          {slides.map((slide, i) => (
            <div key={i} style={{ 
              position: 'absolute', top: 0, left: 0, right: 0,
              opacity: activeSlide === i ? 1 : 0,
              transform: activeSlide === i ? 'translateY(0) scale(1)' : 'translateY(20px) scale(0.98)',
              filter: activeSlide === i ? 'blur(0)' : 'blur(4px)',
              transition: 'all 1s cubic-bezier(0.25, 1, 0.5, 1)',
              display: 'flex', flexDirection: 'column', alignItems: 'center'
            }}>
              <div style={{ padding: '4px 12px', background: 'rgba(59, 130, 246, 0.2)', borderRadius: '20px', border: '1px solid rgba(59, 130, 246, 0.3)', color: '#60a5fa', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '1rem' }}>
                System Core Feature
              </div>
              <h2 style={{ fontSize: '2.8rem', fontWeight: 900, color: isDarkMode ? '#60a5fa' : '#fff', letterSpacing: '-0.02em', margin: 0, textShadow: '0 0 30px rgba(59, 130, 246, 0.5)' }}>{slide.title}</h2>
              <p style={{ color: '#94a3b8', fontSize: '1.2rem', marginTop: '1.25rem', lineHeight: 1.6, maxWidth: '650px', fontWeight: 500 }}>{slide.desc}</p>
            </div>
          ))}
        </div>
        
        {/* Pagination Controls */}
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '2rem' }}>
          {slides.map((_, i) => (
            <div key={i} onClick={() => setActiveSlide(i)} style={{ 
              width: activeSlide === i ? '40px' : '10px', 
              height: '10px', 
              borderRadius: '5px', 
              backgroundColor: activeSlide === i ? '#3b82f6' : 'rgba(255,255,255,0.2)',
              boxShadow: activeSlide === i ? '0 0 15px rgba(59, 130, 246, 0.8)' : 'none',
              transition: 'all 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)', cursor: 'pointer'
            }} />
          ))}
        </div>
      </div>

      <style>{`
        @keyframes spin-slow { 100% { transform: rotate(360deg); } }
        @keyframes spin-reverse-fast { 100% { transform: rotate(-360deg); } }
        @keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-20px); } }
        @keyframes pulse { 0% { opacity: 0.4; transform: scale(1); } 100% { opacity: 0.8; transform: scale(1.05); } }
        @keyframes scanline { 0% { transform: translateY(-100%); opacity: 0; } 10% { opacity: 1; } 90% { opacity: 1; } 100% { transform: translateY(200px); opacity: 0; } }
        @keyframes drift { from { transform: translateX(0); } to { transform: translateX(200%); } }
        .floating-label {
          position: absolute;
          background: rgba(15, 23, 42, 0.7);
          border: 1px solid rgba(255,255,255,0.1);
          backdrop-filter: blur(12px);
          padding: 10px 20px;
          border-radius: 30px;
          display: flex;
          align-items: center;
          gap: 12px;
          color: #fff;
          font-size: 0.8rem;
          box-shadow: 0 10px 25px -5px rgba(0,0,0,0.5);
          animation: float 6s ease-in-out infinite;
          white-space: nowrap;
        }
      `}</style>
    </div>
  );
};


export default function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, state, toggleTheme, setRegistrationStep } = useApp();
  const isDarkMode = state.isDarkMode;

  const [mode, setMode] = useState<typeof state.registrationStep>(state.registrationStep);
  const [showPassword, setShowPassword] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [registered, setRegistered] = useState(false); // success banner

  useEffect(() => {
    const errCode = searchParams.get('error');
    if (errCode === 'oauth_failed') setError('Google Sign-In failed. Please try again.');
    if (errCode === 'no_email') setError('Could not retrieve email from Google account.');
    if (errCode === 'no_code') setError('Google authentication was cancelled.');
    if (errCode === 'invalid_oauth') setError('Invalid OAuth response data.');
  }, [searchParams]);

  // Login form
  const [email, setEmail] = useState(state.registrationEmail);
  const [password, setPassword] = useState('');

  // Verify form
  const [otp, setOtp] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(120);

  // Forgot Password
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if ((mode === 'verify' || mode === 'reset') && otpCountdown > 0) {
      timer = setInterval(() => setOtpCountdown(c => c - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [mode, otpCountdown]);

  // Register form
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regSpec, setRegSpec] = useState('Neurology');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await login(email, password);
      setRegistrationStep('login', ''); // Clear on success
      navigate('/dashboard');
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      if (detail && typeof detail === 'object' && detail.unverified) {
        setMode('verify');
        setRegistrationStep('verify', email);
        setOtpCountdown(120);
        setInfoMsg('Please verify your email to log in. We just sent a new OTP.');
      } else {
        setError(typeof detail === 'string' ? detail : 'Invalid email or password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regPassword !== regConfirm) {
      setError('Passwords do not match. Please try again.');
      return;
    }
    setError(''); setLoading(true);
    try {
      await DB.auth.register({
        name: regName, email: regEmail, password: regPassword, specialization: regSpec,
      });
      setEmail(regEmail);
      setMode('verify');
      setRegistrationStep('verify', regEmail);
      setOtpCountdown(120);
      setRegistered(false);
      setError('');
      setInfoMsg('Registration successful! Please check your email for the verification code.');

    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Registration failed. That email may already exist.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await DB.auth.verifyOtp(email, otp);
      setRegistered(true);
      setMode('login');
      setRegistrationStep('login', ''); // Clear on success
      setPassword('');
      setError('');
      setInfoMsg('');
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Invalid OTP code.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setInfoMsg(''); setLoading(true);
    try {
      await DB.auth.forgotPassword(resetEmail);
      setMode('reset');
      setRegistrationStep('reset', resetEmail);
      setOtpCountdown(120);
      setInfoMsg('A reset code has been sent to your email.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Account not found.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== newPasswordConfirm) { setError('Passwords do not match.'); return; }
    setError(''); setInfoMsg(''); setLoading(true);
    try {
      await DB.auth.resetPassword({ email: resetEmail, otp: resetOtp, new_password: newPassword });
      setMode('login');
      setRegistrationStep('login', '');
      setInfoMsg('Password reset successful. You can now log in.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Invalid code or reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setError(''); setLoading(true);
    try {
      await DB.auth.resendOtp(email);
      setOtpCountdown(120);
      setInfoMsg('A new verification code has been sent to your email.');
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Failed to resend OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-root" style={{ display: 'flex', height: '100vh', width: '100vw', backgroundColor: isDarkMode ? '#020617' : '#f8fafc', overflow: 'hidden', color: isDarkMode ? '#fff' : '#0f172a', transition: 'background-color 0.5s ease' }}>
      
      {/* Left Column: Form Panel */}
      <div className="login-panel" style={{ 
        width: '38%', display: 'flex', flexDirection: 'column', padding: '4rem', position: 'relative', zIndex: 30,
        overflowY: 'auto',
        backgroundColor: isDarkMode ? 'rgba(2, 6, 23, 0.7)' : '#ffffff', 
        backdropFilter: isDarkMode ? 'blur(10px)' : 'none',
        boxShadow: isDarkMode ? 'none' : '20px 0 50px rgba(0,0,0,0.05)',
        transition: 'all 0.5s ease'
      }}>

        {/* Theme Toggle & Logo Section */}
        <div className="login-logo-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: 800, fontSize: '1.2rem', letterSpacing: '0.05em' }}>
            <div style={{ 
              width: '32px', height: '32px', 
              background: isDarkMode ? 'linear-gradient(135deg, #3b82f6, #8b5cf6)' : '#0f172a', 
              borderRadius: '8px', display: 'flex', justifyContent: 'center', alignItems: 'center', color: 'white',
              boxShadow: isDarkMode ? '0 0 15px rgba(59, 130, 246, 0.5)' : 'none',
              animation: isDarkMode ? 'pulse 3s infinite alternate' : 'none'
            }}>
              <Activity size={18} />
            </div>
            <span style={{ 
              background: isDarkMode ? 'linear-gradient(to right, #fff, #94a3b8)' : 'none', 
              WebkitBackgroundClip: isDarkMode ? 'text' : 'border-box', 
              WebkitTextFillColor: isDarkMode ? 'transparent' : '#0f172a' 
            }}>
              NEUROSENSE ANALYTICS
            </span>
          </div>

          <button type="button" onClick={toggleTheme} style={{
            background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#f1f5f9',
            border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #e2e8f0',
            color: isDarkMode ? '#94a3b8' : '#64748b',
            borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', transition: 'all 0.3s ease'
          }}>
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        <div className="login-form-wrap" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ marginBottom: '1.5rem' }}>
            <h1 className="login-heading" style={{ fontSize: '3rem', marginBottom: '0.75rem', fontWeight: 900, letterSpacing: '-0.02em', lineHeight: 1.1, color: isDarkMode ? '#fff' : '#0f172a' }}>
              {mode === 'login' ? 'Portal Access' : mode === 'verify' ? 'Verify Identity' : 'Clinical Entry'}
            </h1>
            <p className="login-desc" style={{ fontSize: '1rem', color: isDarkMode ? '#94a3b8' : '#64748b', lineHeight: 1.6, marginBottom: '2.5rem', fontWeight: 500 }}>
              {mode === 'login'
                ? 'Securely authenticate to access multimodal diagnostic tools and encrypted patient records.'
                : mode === 'verify'
                ? 'An authentication code has been dispatched to your verified clinician email.'
                : 'Initialize your clinical profile to begin using advanced neurological meta-analysis.'}
            </p>

            {/* Mode Switcher */}
            {mode !== 'verify' && mode !== 'reset' && (
              <div style={{ display: 'flex', padding: '4px', backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#f8fafc', borderRadius: '12px', border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #e2e8f0', marginBottom: '2.5rem' }}>
                {(['login', 'register'] as const).map(m => (
                  <button key={m} type="button" onClick={() => { setMode(m); setRegistrationStep(m, email); setError(''); setInfoMsg(''); setRegistered(false); }}
                    style={{
                      flex: 1, padding: '0.75rem', border: 'none', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 700, borderRadius: '8px',
                      backgroundColor: mode === m ? (isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#0f172a') : 'transparent',
                      color: mode === m ? (isDarkMode ? '#60a5fa' : '#ffffff') : (isDarkMode ? '#64748b' : '#64748b'),
                      transition: 'all 0.3s ease',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                      boxShadow: mode === m && isDarkMode ? '0 0 10px rgba(59, 130, 246, 0.2)' : 'none',
                    }}>
                    {m === 'login' ? <><LogIn size={16} /> Sign In</> : <><UserPlus size={16} /> Register</>}
                  </button>
                ))}
              </div>
            )}

            {/* Error/Success Messages */}
            {error && (
              <div style={{ backgroundColor: isDarkMode ? 'rgba(239, 68, 68, 0.1)' : '#fef2f2', border: isDarkMode ? '1px solid rgba(239, 68, 68, 0.2)' : '1px solid #fecaca', borderRadius: '12px', padding: '1rem', marginBottom: '2rem', color: isDarkMode ? '#f87171' : '#b91c1c', fontSize: '0.9rem', fontWeight: 500, display: 'flex', gap: '0.5rem' }}>
                <span>⚠</span> {error}
              </div>
            )}
            {infoMsg && (
              <div style={{ backgroundColor: isDarkMode ? 'rgba(16, 185, 129, 0.1)' : '#f0fdf4', border: isDarkMode ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid #bbf7d0', borderRadius: '12px', padding: '1rem', marginBottom: '2rem', color: isDarkMode ? '#34d399' : '#15803d', fontSize: '0.9rem', fontWeight: 500, display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <CheckCircle size={18} /> {infoMsg}
              </div>
            )}
            {registered && mode === 'login' && (
              <div style={{ backgroundColor: isDarkMode ? 'rgba(16, 185, 129, 0.1)' : '#f0fdf4', border: isDarkMode ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid #bbf7d0', borderRadius: '12px', padding: '1rem', marginBottom: '2rem', color: isDarkMode ? '#34d399' : '#15803d', fontSize: '0.9rem', fontWeight: 500, display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <CheckCircle size={18} /> Verification successful. Please sign in to your new profile.
              </div>
            )}

            {/* ── FORMS ── */}
            <div style={{ position: 'relative' }}>
              
              {mode === 'verify' && (
                <form onSubmit={handleVerify} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                   <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 800, color: isDarkMode ? '#475569' : '#64748b', letterSpacing: '0.1em' }}>OTP CODE</label>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: otpCountdown > 0 ? (isDarkMode ? '#60a5fa' : '#3b82f6') : (isDarkMode ? '#ef4444' : '#dc2626') }}>
                        {otpCountdown > 0 ? `${Math.floor(otpCountdown / 60)}:${(otpCountdown % 60).toString().padStart(2, '0')}` : 'Expired'}
                      </span>
                    </div>
                    <input type="text" placeholder="••••••" value={otp} onChange={e => setOtp(e.target.value)} required maxLength={6}
                      style={{ 
                        backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff', 
                        border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', 
                        borderRadius: '12px', 
                        padding: '1.25rem', color: isDarkMode ? '#fff' : '#0f172a', fontSize: '1.5rem', fontWeight: 800, textAlign: 'center', letterSpacing: '0.5em',
                        outline: 'none', transition: 'border-color 0.3s ease'
                      }} />
                  </div>
                  <button type="submit" className="premium-btn" disabled={loading} style={{ padding: '1.25rem', borderRadius: '12px', border: 'none', background: isDarkMode ? 'linear-gradient(135deg, #3b82f6, #2563eb)' : '#0f172a', color: '#fff', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem' }}>
                    {loading ? <Loader2 className="animate-spin" /> : 'Confirm Identity'}
                  </button>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
                    <button type="button" onClick={handleResendOtp} disabled={otpCountdown > 0} style={{ background: 'none', border: 'none', color: otpCountdown > 0 ? (isDarkMode ? '#475569' : '#cbd5e1') : (isDarkMode ? '#3b82f6' : '#2563eb'), fontSize: '0.85rem', cursor: otpCountdown > 0 ? 'not-allowed' : 'pointer', textDecoration: 'underline', fontWeight: isDarkMode ? 400 : 600 }}>Resend code</button>
                    <button type="button" onClick={() => { setMode('login'); setRegistrationStep('login', ''); setError(''); setInfoMsg(''); }} 
                      style={{ background: 'none', border: 'none', color: isDarkMode ? '#475569' : '#94a3b8', fontSize: '0.85rem', cursor: 'pointer', textDecoration: 'underline' }}>
                      Back to Login
                    </button>
                  </div>
                </form>
              )}

              {mode === 'login' && (
                <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 800, color: isDarkMode ? '#475569' : '#64748b', letterSpacing: '0.1em' }}>CLINICIAN EMAIL</label>
                    <input type="email" placeholder="email@medical.org" value={email} onChange={e => setEmail(e.target.value)} required
                      style={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff', border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', borderRadius: '12px', padding: '1rem', color: isDarkMode ? '#fff' : '#0f172a', outline: 'none' }} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 800, color: isDarkMode ? '#475569' : '#64748b', letterSpacing: '0.1em' }}>SECURE PASSWORD</label>
                    <div style={{ position: 'relative' }}>
                      <input type={showPassword ? 'text' : 'password'} placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} required
                        style={{ width: '100%', backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff', border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', borderRadius: '12px', padding: '1rem', color: isDarkMode ? '#fff' : '#0f172a', outline: 'none' }} />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: isDarkMode ? '#475569' : '#94a3b8', cursor: 'pointer' }}>
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <button type="button" onClick={() => { setMode('forgot'); setError(''); setInfoMsg(''); }} 
                        style={{ background: 'none', border: 'none', color: isDarkMode ? '#60a5fa' : '#3b82f6', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600 }}>
                        Forgot Password?
                      </button>
                    </div>
                  </div>
                  <button type="submit" className="premium-btn" disabled={loading} style={{ padding: '1.25rem', borderRadius: '12px', border: 'none', background: isDarkMode ? 'linear-gradient(135deg, #3b82f6, #2563eb)' : '#0f172a', color: '#fff', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', boxShadow: isDarkMode ? '0 10px 20px -5px rgba(59, 130, 246, 0.4)' : '0 4px 6px rgba(0,0,0,0.1)' }}>
                    {loading ? <Loader2 className="animate-spin" /> : <><LogIn size={18} /> Authenticate Session</>}
                  </button>
                  <div style={{ textAlign: 'center', color: isDarkMode ? '#475569' : '#cbd5e1', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '1rem', fontWeight: 600 }}>
                    <div style={{ flex: 1, height: '1px', background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#e2e8f0' }} /> OR <div style={{ flex: 1, height: '1px', background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#e2e8f0' }} />
                  </div>
                  <button type="button" onClick={() => window.location.href = `${BASE}/auth/google/login`}
                    style={{ padding: '1rem', borderRadius: '12px', border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', background: isDarkMode ? 'rgba(255,255,255,0.02)' : '#fff', color: isDarkMode ? '#fff' : '#334155', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem' }}>
                    <img src="https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg" alt="G" style={{ width: '18px' }} />
                    Sign in with Google
                  </button>
                </form>
              )}

              {mode === 'forgot' && (
                <form onSubmit={handleForgotPassword} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 800, color: isDarkMode ? '#475569' : '#64748b', letterSpacing: '0.1em' }}>CLINICIAN EMAIL</label>
                    <input type="email" placeholder="email@medical.org" value={resetEmail} onChange={e => setResetEmail(e.target.value)} required
                      style={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff', border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', borderRadius: '12px', padding: '1rem', color: isDarkMode ? '#fff' : '#0f172a', outline: 'none' }} />
                  </div>
                  <button type="submit" className="premium-btn" disabled={loading} style={{ padding: '1.25rem', borderRadius: '12px', border: 'none', background: isDarkMode ? 'linear-gradient(135deg, #3b82f6, #2563eb)' : '#0f172a', color: '#fff', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem' }}>
                    {loading ? <Loader2 className="animate-spin" /> : 'Send Reset Code'}
                  </button>
                  <button type="button" onClick={() => { setMode('login'); setError(''); setInfoMsg(''); }} 
                    style={{ background: 'none', border: 'none', color: isDarkMode ? '#475569' : '#94a3b8', fontSize: '0.85rem', cursor: 'pointer', textDecoration: 'underline' }}>
                    Back to Login
                  </button>
                </form>
              )}

              {mode === 'reset' && (
                <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 800, color: isDarkMode ? '#475569' : '#64748b', letterSpacing: '0.1em' }}>RESET CODE</label>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: otpCountdown > 0 ? (isDarkMode ? '#60a5fa' : '#3b82f6') : (isDarkMode ? '#ef4444' : '#dc2626') }}>
                        {otpCountdown > 0 ? `${Math.floor(otpCountdown / 60)}:${(otpCountdown % 60).toString().padStart(2, '0')}` : 'Expired'}
                      </span>
                    </div>
                    <input type="text" placeholder="••••••" value={resetOtp} onChange={e => setResetOtp(e.target.value)} required maxLength={6}
                      style={{ 
                        backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff', border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', 
                        borderRadius: '12px', padding: '1rem', color: isDarkMode ? '#fff' : '#0f172a', fontSize: '1.25rem', fontWeight: 800, textAlign: 'center', letterSpacing: '0.5em', outline: 'none'
                      }} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 800, color: isDarkMode ? '#475569' : '#64748b', letterSpacing: '0.1em' }}>NEW PASSWORD</label>
                    <input type="password" placeholder="••••••••" value={newPassword} onChange={e => setNewPassword(e.target.value)} required minLength={6}
                      style={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff', border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', borderRadius: '12px', padding: '1rem', color: isDarkMode ? '#fff' : '#0f172a', outline: 'none' }} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 800, color: isDarkMode ? '#475569' : '#64748b', letterSpacing: '0.1em' }}>CONFIRM PASSWORD</label>
                    <input type="password" placeholder="••••••••" value={newPasswordConfirm} onChange={e => setNewPasswordConfirm(e.target.value)} required minLength={6}
                      style={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff', border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', borderRadius: '12px', padding: '1rem', color: isDarkMode ? '#fff' : '#0f172a', outline: 'none' }} />
                  </div>
                  <button type="submit" className="premium-btn" disabled={loading} style={{ padding: '1.25rem', borderRadius: '12px', border: 'none', background: isDarkMode ? 'linear-gradient(135deg, #3b82f6, #2563eb)' : '#0f172a', color: '#fff', fontWeight: 800, cursor: 'pointer' }}>
                    {loading ? <Loader2 className="animate-spin" /> : 'Reset Password'}
                  </button>
                  <button type="button" onClick={() => { setMode('login'); setRegistrationStep('login', ''); setError(''); setInfoMsg(''); }} 
                    style={{ background: 'none', border: 'none', color: isDarkMode ? '#475569' : '#94a3b8', fontSize: '0.85rem', cursor: 'pointer', textDecoration: 'underline', marginTop: '0.5rem' }}>
                    Back to Login
                  </button>
                </form>
              )}

              {mode === 'register' && (
                <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div className="register-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <label style={{ fontSize: '0.7rem', fontWeight: 800, color: isDarkMode ? '#475569' : '#64748b', letterSpacing: '0.1em' }}>FULL NAME</label>
                      <input type="text" placeholder="Dr. Smith" value={regName} onChange={e => setRegName(e.target.value)} required
                        style={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff', border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', borderRadius: '12px', padding: '0.75rem', color: isDarkMode ? '#fff' : '#0f172a', outline: 'none' }} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <label style={{ fontSize: '0.7rem', fontWeight: 800, color: isDarkMode ? '#475569' : '#64748b', letterSpacing: '0.1em' }}>SPECIALIZATION</label>
                      <select value={regSpec} onChange={e => setRegSpec(e.target.value)}
                        style={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff', border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', borderRadius: '12px', padding: '0.75rem', color: isDarkMode ? '#fff' : '#0f172a', outline: 'none' }}>
                        {['Neurology', 'Psychiatry', 'Geriatrics', 'Genetics', 'Radiology', 'General'].map(s => <option key={s} style={{ backgroundColor: isDarkMode ? '#0f172a' : '#fff' }}>{s}</option>)}
                      </select>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    <label style={{ fontSize: '0.7rem', fontWeight: 800, color: isDarkMode ? '#475569' : '#64748b', letterSpacing: '0.1em' }}>EMAIL ADDRESS</label>
                    <input type="email" placeholder="clinician@hospital.org" value={regEmail} onChange={e => setRegEmail(e.target.value)} required
                      style={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff', border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', borderRadius: '12px', padding: '0.75rem', color: isDarkMode ? '#fff' : '#0f172a', outline: 'none' }} />
                  </div>
                  <div className="register-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <label style={{ fontSize: '0.7rem', fontWeight: 800, color: isDarkMode ? '#475569' : '#64748b', letterSpacing: '0.1em' }}>PASSWORD</label>
                      <input type="password" placeholder="••••••••" value={regPassword} onChange={e => setRegPassword(e.target.value)} required minLength={6}
                        style={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff', border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', borderRadius: '12px', padding: '0.75rem', color: isDarkMode ? '#fff' : '#0f172a', outline: 'none' }} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <label style={{ fontSize: '0.7rem', fontWeight: 800, color: isDarkMode ? '#475569' : '#64748b', letterSpacing: '0.1em' }}>CONFIRM</label>
                      <input type="password" placeholder="••••••••" value={regConfirm} onChange={e => setRegConfirm(e.target.value)} required minLength={6}
                        style={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff', border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #cbd5e1', borderRadius: '12px', padding: '0.75rem', color: isDarkMode ? '#fff' : '#0f172a', outline: 'none' }} />
                    </div>
                  </div>
                  <button type="submit" className="premium-btn" disabled={loading} style={{ padding: '1.25rem', borderRadius: '12px', border: 'none', background: isDarkMode ? 'linear-gradient(135deg, #3b82f6, #8b5cf6)' : '#0f172a', color: '#fff', fontWeight: 800, cursor: 'pointer', marginTop: '1rem' }}>
                    {loading ? <Loader2 className="animate-spin" /> : 'Register Clinician Account'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Footer Info */}
        <div style={{ display: 'flex', justifyContent: 'space-between', color: isDarkMode ? '#475569' : '#94a3b8', fontSize: '0.75rem', fontWeight: 600 }}>
          <span>© 2026 NEUROSENSE v2.1.0</span>
        </div>
      </div>
      
      {/* Dynamic Interactive Slider Divider */}
      <div className="login-pane-divider" style={{
        width: '0', height: '100%', position: 'relative', zIndex: 100,
        backgroundColor: 'transparent',
        cursor: 'col-resize', transition: 'all 0.4s ease', display: 'flex', justifyContent: 'center', flexShrink: 0
      }}>
        <div className="divider-glow-line" style={{
          width: '2px', height: '100%', backgroundColor: '#3b82f6', opacity: 0,
          boxShadow: '0 0 20px rgba(59, 130, 246, 0.9)', transition: 'opacity 0.4s ease'
        }} />
      </div>

      {/* Right Column: Mesmerizing Interactive Visual */}
      <div className="login-visual" style={{ width: '62%', height: '100%', position: 'relative' }}>
        <MesmerizingVisual />
        {isDarkMode && <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', boxShadow: 'inset 50px 0 100px -50px #020617' }} />}
      </div>

      <style>{`
        @keyframes pulse { to { transform: scale(1.05); box-shadow: 0 0 25px rgba(59, 130, 246, 0.7); } }
        .premium-btn { transition: transform 0.2s ease, filter 0.2s ease; }
        .premium-btn:hover { transform: translateY(-2px); filter: brightness(1.1); }
        .premium-btn:active { transform: translateY(0); }
        .animate-spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        input:focus { border-color: rgba(59, 130, 246, 0.5) !important; box-shadow: 0 0 10px rgba(59, 130, 246, 0.2); }
        
        .login-pane-divider:hover {
          width: 20px !important;
          margin-left: -10px;
          margin-right: -10px;
          background-color: ${isDarkMode ? 'rgba(59, 130, 246, 0.05)' : 'rgba(59, 130, 246, 0.02)'} !important;
        }
        .login-pane-divider:hover .divider-glow-line {
          opacity: 1 !important;
        }

        /* ── Modern Subtle Scrollbar ── */
        .login-panel::-webkit-scrollbar {
          width: 6px;
        }
        .login-panel::-webkit-scrollbar-track {
          background: transparent;
        }
        .login-panel::-webkit-scrollbar-thumb {
          background: ${isDarkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'};
          border-radius: 10px;
        }
        .login-panel::-webkit-scrollbar-thumb:hover {
          background: #3b82f6;
        }

        /* ── Responsive / Mobile Fixes ───────────────────────── */
        @media (max-width: 900px) {
          .login-panel { padding: 2.5rem !important; }
          .login-heading { font-size: 2.4rem !important; }
        }
        @media (max-width: 768px) {
          .login-root {
            flex-direction: column !important;
            height: auto !important;
            min-height: 100svh !important;
            overflow-y: auto !important;
            overflow-x: hidden !important;
          }
          .login-panel {
            width: 100% !important;
            padding: 1.75rem !important;
            overflow-y: visible !important;
            min-height: 100svh;
            border-right: none !important;
            box-shadow: none !important;
          }
          .login-visual { display: none !important; }
          .login-logo-row { margin-bottom: 2rem !important; }
          .login-form-wrap { justify-content: flex-start !important; padding-top: 1rem; }
          .login-heading { font-size: 2rem !important; }
          .login-desc { font-size: 0.875rem !important; margin-bottom: 1.5rem !important; }
          .register-grid { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 480px) {
          .login-panel { padding: 1.25rem !important; }
          .login-heading { font-size: 1.75rem !important; }
        }
      `}</style>
    </div>
  );
}
