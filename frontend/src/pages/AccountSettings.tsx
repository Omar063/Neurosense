import { useState, useRef, useEffect } from 'react';
import { Camera, Shield, User, Save, Loader2, CheckCircle, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DB, BASE } from '../services/dbApi';

export default function AccountSettings() {
  const { state, setDoctor, setDeletionRequested } = useApp();
  const doctor = state.currentDoctor;

  const [name, setName]     = useState(doctor?.name ?? '');
  const [spec, setSpec]     = useState(doctor?.specialization ?? 'Neurology');
  const [email]             = useState(doctor?.email ?? '');   // email read-only

  const [curPw, setCurPw]   = useState('');
  const [newPw, setNewPw]   = useState('');
  const [confPw, setConfPw] = useState('');

  const [showCurPw, setShowCurPw]   = useState(false);
  const [showNewPw, setShowNewPw]   = useState(false);
  const [showConfPw, setShowConfPw] = useState(false);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [saving, setSaving] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [saved, setSaved]   = useState(false);
  const [pwMsg, setPwMsg]   = useState('');
  const [pwErr, setPwErr]   = useState('');

  // Delete account
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteOtp, setDeleteOtp] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');
  const deleteOtpSent = state.deletionRequested;
  const [deleteCountdown, setDeleteCountdown] = useState(120);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (deleteOtpSent && deleteCountdown > 0) {
      timer = setInterval(() => setDeleteCountdown(c => c - 1), 1000);
    }
    // If otp was already sent, make sure confirm box is open
    if (deleteOtpSent) setShowDeleteConfirm(true);
    return () => clearInterval(timer);
  }, [deleteOtpSent, deleteCountdown]);

  const handleRequestDelete = async () => {
    if (!doctor?.email) return;
    setDeleteLoading(true);
    setDeleteErr('');
    try {
      await DB.auth.requestDelete(doctor.email);
      setDeletionRequested(true);
      setDeleteCountdown(120);
    } catch (err: any) {
      setDeleteErr(err?.response?.data?.detail || 'Failed to request deletion OTP.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!doctor?.email || !deleteOtp) return;
    setDeleteLoading(true);
    setDeleteErr('');
    try {
      await DB.auth.confirmDelete(doctor.email, deleteOtp);
      // Logout and redirect
      localStorage.clear();
      window.location.href = '/login';
    } catch (err: any) {
      setDeleteErr(err?.response?.data?.detail || 'Invalid OTP or deletion failed.');
    } finally {
      setDeleteLoading(false);
    }
  };

  useEffect(() => {
    if (doctor?.profile_photo_path) {
      setAvatarUrl(`${BASE}/download/media?path=${encodeURIComponent(doctor.profile_photo_path)}`);
    } else {
      const savedAvatar = localStorage.getItem(`neurosense_avatar_${doctor?.id}`);
      if (savedAvatar) setAvatarUrl(savedAvatar);
    }
  }, [doctor]);

  const initials = name.trim().split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || 'DR';

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && doctor?.id) {
      // Show local preview immediately
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarUrl(reader.result as string);
      };
      reader.readAsDataURL(file);

      try {
        // Upload to backend
        const res = await DB.auth.uploadPhoto(doctor.id, file);
        // Update local doctor state with new photo path
        localStorage.setItem('neurosense_doctor', JSON.stringify(res.data));
        window.dispatchEvent(new Event('avatar_updated')); // Tell TopBar to re-render
      } catch (err) {
        console.error("Failed to upload photo", err);
      }
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctor?.id) return;
    setSaving(true); setSaved(false);
    try {
      const res = await DB.auth.updateProfile(doctor.id, name, spec);
      const updatedDoctor = res.data;
      // Update global context so TopBar/Sidebar refresh immediately
      setDoctor(updatedDoctor);
    } catch (err) {
      console.error('Failed to save profile', err);
    } finally {
      setSaving(false); setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr(''); setPwMsg('');
    if (newPw !== confPw) { setPwErr('New passwords do not match.'); return; }
    if (newPw.length < 6) { setPwErr('Password must be at least 6 characters.'); return; }
    setPwSaving(true);
    try {
      // Verify current password by trying to login
      await DB.auth.login(email, curPw);
      
      if (!doctor?.id) {
        setPwErr('Doctor ID missing. Please log in again.');
        return;
      }

      await DB.auth.updatePassword(doctor.id, newPw);
      
      setPwMsg('Password updated successfully.');
      setCurPw(''); setNewPw(''); setConfPw('');
    } catch {
      setPwErr('Current password is incorrect or update failed.');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div style={{ width: '100%' }}>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, margin: 0 }}>Account Settings</h1>
          <p className="text-muted" style={{ marginTop: '0.25rem' }}>Manage your profile and security credentials.</p>
        </div>
      </div>

      {/* Profile */}
      <div className="card mb-6">
        <div className="card-header flex items-center gap-2 font-bold" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
          <User size={16} style={{ color: 'var(--accent-blue)' }} /> Profile Information
        </div>
        <form onSubmit={handleSaveProfile}>
          <div className="card-body flex gap-8">
            {/* Avatar */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ width: '100px', height: '100px', borderRadius: '12px', backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#111827', display: 'flex', alignItems: 'center', justifyContent: 'center', color: state.isDarkMode ? '#60a5fa' : '#fff', fontSize: '2rem', fontWeight: 700, flexShrink: 0, overflow: 'hidden' }}>
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  initials
                )}
              </div>
              <input type="file" ref={fileInputRef} onChange={handlePhotoUpload} accept="image/*" style={{ display: 'none' }} />
              <button type="button" onClick={() => fileInputRef.current?.click()} className="btn btn-secondary" style={{ padding: '0.4rem 0.75rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Camera size={13} /> Change Photo
              </button>
            </div>

            {/* Fields */}
            <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
              <div className="input-group" style={{ width: 'calc(50% - 0.5rem)', margin: 0 }}>
                <label className="input-label">FULL NAME</label>
                <input type="text" className="input-field" value={name} onChange={e => setName(e.target.value)} required />
              </div>
              <div className="input-group" style={{ width: 'calc(50% - 0.5rem)', margin: 0 }}>
                <label className="input-label">SPECIALIZATION</label>
                <select className="input-field" value={spec} onChange={e => setSpec(e.target.value)}>
                  {['Neurology', 'Psychiatry', 'Geriatrics', 'Genetics', 'Radiology', 'General'].map(s => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="input-group" style={{ width: '100%', margin: 0 }}>
                <label className="input-label">EMAIL (READ-ONLY)</label>
                <input type="email" className="input-field" value={email} readOnly
                  style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.03)' : '#f9fafb', color: 'var(--text-secondary)', cursor: 'not-allowed' }} />
              </div>
              <div className="input-group" style={{ width: 'calc(50% - 0.5rem)', margin: 0 }}>
                <label className="input-label">ROLE</label>
                <input type="text" className="input-field" value={doctor?.role ?? '—'} readOnly
                  style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.03)' : state.isDarkMode ? 'rgba(255,255,255,0.03)' : '#f9fafb', color: 'var(--text-secondary)', cursor: 'not-allowed', textTransform: 'capitalize' }} />
              </div>
              <div className="input-group" style={{ width: 'calc(50% - 0.5rem)', margin: 0 }}>
                <label className="input-label">DOCTOR ID</label>
                <input type="text" className="input-field" value={doctor?.id ?? '—'} readOnly
                  style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.03)' : state.isDarkMode ? 'rgba(255,255,255,0.03)' : '#f9fafb', color: 'var(--text-secondary)', cursor: 'not-allowed', fontFamily: 'monospace', fontSize: '0.85rem' }} />
              </div>
            </div>
          </div>

          <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', alignItems: 'center' }}>
            {saved && (
              <span style={{ color: 'var(--accent-green)', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <CheckCircle size={14} /> Saved
              </span>
            )}
            <button type="submit" className="btn btn-primary" style={{ backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#111827', color: state.isDarkMode ? '#60a5fa' : '#fff' }} disabled={saving}>
              {saving ? <><Loader2 size={14} style={{ marginRight: '0.4rem', animation: 'spin 1s linear infinite' }} />Saving…</> : <><Save size={14} style={{ marginRight: '0.4rem' }} />Save Profile</>}
            </button>
          </div>
        </form>
      </div>

      {/* Password */}
      <div className="card">
        <div className="card-header flex items-center gap-2 font-bold" style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa' }}>
          <Shield size={16} style={{ color: 'var(--accent-blue)' }} /> Change Password
        </div>
        <form onSubmit={handleChangePassword}>
          <div className="card-body" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <div className="input-group" style={{ width: '100%', margin: 0 }}>
              <label className="input-label">CURRENT PASSWORD</label>
              <div style={{ position: 'relative' }}>
                <input type={showCurPw ? "text" : "password"} className="input-field" value={curPw} onChange={e => setCurPw(e.target.value)} required placeholder="••••••••" style={{ width: '100%', paddingRight: '2.5rem' }} />
                <button type="button" onClick={() => setShowCurPw(!showCurPw)} style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer' }}>
                  {showCurPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div className="input-group" style={{ width: 'calc(50% - 0.5rem)', margin: 0 }}>
              <label className="input-label">NEW PASSWORD</label>
              <div style={{ position: 'relative' }}>
                <input type={showNewPw ? "text" : "password"} className="input-field" value={newPw} onChange={e => setNewPw(e.target.value)} required placeholder="Min 6 characters" minLength={6} style={{ width: '100%', paddingRight: '2.5rem' }} />
                <button type="button" onClick={() => setShowNewPw(!showNewPw)} style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer' }}>
                  {showNewPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div className="input-group" style={{ width: 'calc(50% - 0.5rem)', margin: 0 }}>
              <label className="input-label">CONFIRM NEW PASSWORD</label>
              <div style={{ position: 'relative' }}>
                <input type={showConfPw ? "text" : "password"} className="input-field" value={confPw} onChange={e => setConfPw(e.target.value)} required placeholder="Re-enter new password"
                  style={{ width: '100%', paddingRight: '2.5rem', borderColor: confPw && confPw !== newPw ? '#fca5a5' : undefined }} />
                <button type="button" onClick={() => setShowConfPw(!showConfPw)} style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer' }}>
                  {showConfPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {confPw && confPw !== newPw && <div style={{ fontSize: '0.75rem', color: state.isDarkMode ? '#f87171' : '#b91c1c', marginTop: '0.25rem' }}>⚠ Passwords do not match</div>}
            </div>

            {pwErr && <div style={{ width: '100%', backgroundColor: state.isDarkMode ? 'rgba(239, 68, 68, 0.1)' : '#fee2e2', border: state.isDarkMode ? '1px solid rgba(239, 68, 68, 0.2)' : '1px solid #fecaca', borderRadius: '6px', padding: '0.6rem 0.75rem', color: state.isDarkMode ? '#f87171' : '#b91c1c', fontSize: '0.8rem' }}>{pwErr}</div>}
            {pwMsg && <div style={{ width: '100%', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', padding: '0.6rem 0.75rem', color: '#166534', fontSize: '0.8rem' }}>✅ {pwMsg}</div>}
          </div>

          <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" style={{ backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#111827', color: state.isDarkMode ? '#60a5fa' : '#fff' }} disabled={pwSaving}>
              {pwSaving ? <><Loader2 size={14} style={{ marginRight: '0.4rem', animation: 'spin 1s linear infinite' }} />Updating…</> : 'Update Password'}
            </button>
          </div>
        </form>
      </div>

      {/* Danger Zone */}
      <div className="card" style={{ marginTop: '2rem', border: '1px solid #fecaca', backgroundColor: state.isDarkMode ? 'rgba(239, 68, 68, 0.03)' : '#fff8f8' }}>
        <div className="card-body">
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            Once you delete your clinician account, all of your patient records and analysis history will be permanently removed. This action cannot be undone.
          </p>
          
          {!showDeleteConfirm ? (
            <button type="button" onClick={() => setShowDeleteConfirm(true)} className="btn" style={{ backgroundColor: '#dc2626', color: 'white', border: 'none' }}>
              Unregister Account
            </button>
          ) : (
            <div style={{ backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              {!deleteOtpSent ? (
                <>
                  <p style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '1rem' }}>Are you absolutely sure?</p>
                  <div className="flex gap-3">
                    <button type="button" onClick={handleRequestDelete} className="btn" style={{ backgroundColor: '#dc2626', color: 'white', border: 'none' }} disabled={deleteLoading}>
                      {deleteLoading ? 'Processing...' : 'Send Verification OTP'}
                    </button>
                    <button type="button" onClick={() => { setShowDeleteConfirm(false); setDeletionRequested(false); }} className="btn btn-secondary">Cancel</button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between items-center mb-2">
                    <p style={{ fontWeight: 600, fontSize: '0.9rem', margin: 0 }}>Verify Deletion</p>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: deleteCountdown > 0 ? '#3b82f6' : '#dc2626' }}>
                      {deleteCountdown > 0 ? `${Math.floor(deleteCountdown / 60)}:${(deleteCountdown % 60).toString().padStart(2, '0')}` : 'Expired'}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>Enter the 6-digit code sent to your email to confirm permanent account deletion.</p>
                  <div className="flex gap-3 items-end">
                    <div className="input-group" style={{ margin: 0, flex: 1 }}>
                      <input type="text" className="input-field" placeholder="••••••" value={deleteOtp} onChange={e => setDeleteOtp(e.target.value)} maxLength={6} style={{ textAlign: 'center', letterSpacing: '0.5em', fontWeight: 800 }} />
                    </div>
                    <button type="button" onClick={handleConfirmDelete} className="btn" style={{ backgroundColor: '#dc2626', color: 'white', border: 'none', height: '42px', opacity: deleteCountdown === 0 ? 0.5 : 1 }} disabled={deleteLoading || deleteOtp.length < 6 || deleteCountdown === 0}>
                      {deleteLoading ? 'Deleting...' : 'Permanently Delete'}
                    </button>
                  </div>
                  {deleteCountdown === 0 && (
                    <button type="button" onClick={handleRequestDelete} style={{ background: 'none', border: 'none', color: '#3b82f6', fontSize: '0.8rem', cursor: 'pointer', textDecoration: 'underline', marginTop: '0.5rem', padding: 0 }}>Resend OTP</button>
                  )}
                </>
              )}
              {deleteErr && <div style={{ marginTop: '1rem', color: '#dc2626', fontSize: '0.8rem', fontWeight: 600 }}>⚠ {deleteErr}</div>}
            </div>
          )}
        </div>
      </div>

      <style>{`@keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }`}</style>
    </div>
  );
}
