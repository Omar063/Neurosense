import { useState } from 'react';
import { X, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function AddPatientModal() {
  const { state, closeAddPatient, addPatient, pushNotification } = useApp();

  const [form, setForm] = useState({
    name: '', age: '', gender: 'Male' as 'Male' | 'Female' | 'Other',
    dob: '', contact: '', email: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  const set = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm(prev => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setSubmitting(true);
    try {
      const patient = await addPatient({
        name: form.name.trim(),
        age: parseInt(form.age),
        gender: form.gender,
        dob: form.dob,
        contact: form.contact.trim(),
        email: form.email.trim(),
      });
      pushNotification({
        type: 'success',
        title: 'Patient Registered',
        message: `${patient.name} has been added with ID ${patient.id}.`,
        patientId: patient.id,
      });
    } catch (e: any) {
      setErr(e?.response?.data?.detail ?? 'Failed to save patient. Is the backend running?');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    // Backdrop
    <div
      onClick={closeAddPatient}
      style={{
        position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.45)',
        zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center',
        animation: 'fadeIn 0.15s ease',
      }}
    >
      {/* Modal */}
      <div
        onClick={e => e.stopPropagation()}
        style={{
          backgroundColor: state.isDarkMode ? 'rgba(2, 6, 23, 0.95)' : '#fff', borderRadius: '12px', width: '520px',
          boxShadow: '0 20px 60px rgba(0,0,0,0.2)', animation: 'slideUp 0.2s ease',
        }}
      >
        {/* Header */}
        <div style={{
          padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-color)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <div className="flex items-center gap-3">
            <div style={{
              width: '36px', height: '36px', borderRadius: '8px',
              backgroundColor: state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : state.isDarkMode ? 'rgba(59, 130, 246, 0.1)' : '#eff6ff', display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: 'var(--accent-blue)',
            }}>
              <UserPlus size={18} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>Register New Patient</h2>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                Patient data will be linked to all subsequent analyses
              </p>
            </div>
          </div>
          <button onClick={closeAddPatient} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: '4px' }}>
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

            <div className="input-group" style={{ margin: 0 }}>
              <label className="input-label">FULL NAME</label>
              <input className="input-field" type="text" placeholder="e.g., Eleanor Vance"
                value={form.name} onChange={set('name')} required />
            </div>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <div className="input-group flex-1" style={{ margin: 0 }}>
                <label className="input-label">AGE</label>
                <input className="input-field" type="number" min={1} max={120} placeholder="72"
                  value={form.age} onChange={set('age')} required />
              </div>
              <div className="input-group flex-1" style={{ margin: 0 }}>
                <label className="input-label">GENDER</label>
                <select className="input-field" value={form.gender} onChange={set('gender')}>
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                </select>
              </div>
              <div className="input-group flex-1" style={{ margin: 0 }}>
                <label className="input-label">DATE OF BIRTH</label>
                <input className="input-field" type="date" value={form.dob} onChange={set('dob')} required />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <div className="input-group flex-1" style={{ margin: 0 }}>
                <label className="input-label">EMAIL</label>
                <input className="input-field" type="email" placeholder="patient@email.com"
                  value={form.email} onChange={set('email')} />
              </div>
              <div className="input-group flex-1" style={{ margin: 0 }}>
                <label className="input-label">CONTACT NUMBER</label>
                <input className="input-field" type="tel" placeholder="+1 234 567 8900"
                  value={form.contact} onChange={set('contact')} />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div style={{
            padding: '1rem 1.5rem', borderTop: '1px solid var(--border-color)',
            display: 'flex', flexDirection: 'column', gap: '0.75rem',
            backgroundColor: state.isDarkMode ? 'rgba(255,255,255,0.02)' : '#f8f9fa', borderRadius: '0 0 12px 12px',
          }}>
            {err && (
              <div style={{ backgroundColor: '#fee2e2', border: '1px solid #fecaca', borderRadius: '6px', padding: '0.6rem 0.75rem', color: '#b91c1c', fontSize: '0.8rem' }}>
                {err}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button type="button" onClick={closeAddPatient} className="btn btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}
                style={{ backgroundColor: '#111827', color: 'white' }}>
                {submitting ? 'Saving to DB…' : 'Register Patient'}
              </button>
            </div>
          </div>
        </form>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(16px) } to { opacity: 1; transform: translateY(0) } }
      `}</style>
    </div>
  );
}
