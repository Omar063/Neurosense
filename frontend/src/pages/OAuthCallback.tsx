import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Loader2 } from 'lucide-react';
import type { DoctorOut } from '../context/AppContext';

export default function OAuthCallback() {
  const navigate = useNavigate();
  const { state, setDoctor } = useApp();

  useEffect(() => {
    const processOAuthCallback = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const encodedData = params.get('data');

        if (!encodedData) {
          setTimeout(() => navigate('/login?error=invalid_oauth', { replace: true }), 1000);
          return;
        }

        const decodedData = decodeURIComponent(encodedData);
        const doctorData: DoctorOut = JSON.parse(decodedData);

        if (!doctorData.id || !doctorData.email || !doctorData.name) {
          setTimeout(() => navigate('/login?error=invalid_oauth', { replace: true }), 1000);
          return;
        }

        // Call setDoctor and wait a moment for context to update
        setDoctor(doctorData);
        
        // Give React time to update context and localStorage
        setTimeout(() => {
          navigate('/dashboard', { replace: true });
        }, 500);
        
      } catch (err: any) {
        console.error("OAuth Callback Error:", err);
        setTimeout(() => navigate('/login?error=invalid_oauth', { replace: true }), 1000);
      }
    };

    processOAuthCallback();
  }, [navigate, setDoctor]);

  return (
    <div style={{ 
      height: '100vh', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center', 
      flexDirection: 'column', 
      gap: '1rem', 
      backgroundColor: state.isDarkMode ? 'rgba(2, 6, 23, 0.95)' : '#fcfcfc'
    }}>
      <Loader2 size={40} style={{ animation: 'spin 1s linear infinite', color: '#666' }} />
      <p style={{ fontWeight: 600, color: '#666' }}>
        Completing Google sign in...
      </p>
      <style>{`@keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }`}</style>
    </div>
  );
}