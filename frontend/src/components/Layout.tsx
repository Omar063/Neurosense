import { Outlet, useLocation } from 'react-router-dom';
import { useState } from 'react';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import AddPatientModal from './AddPatientModal';
import { useApp } from '../context/AppContext';
import { NeuralNetworkCanvas } from './NeuralNetworkCanvas';

export default function Layout() {
  const { state } = useApp();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const closeMobileNav = () => setMobileNavOpen(false);
  const toggleMobileNav = () => setMobileNavOpen(o => !o);

  return (
    <div className="app-container" style={{
      position: 'relative',
      backgroundColor: state.isDarkMode ? '#020617' : 'var(--bg-main)',
      width: '100%',
      maxWidth: '100%'
    }}>
      {state.isDarkMode && (
        <>
          <div style={{ position: 'absolute', width: '100%', height: '100%', background: 'radial-gradient(circle at 50% 50%, rgba(59, 130, 246, 0.05) 0%, rgba(2, 6, 23, 1) 100%)', zIndex: 0 }} />
          <NeuralNetworkCanvas />
        </>
      )}

      {/*
        CRITICAL FIX: backdrop must be INSIDE this flex wrapper.
        The wrapper's zIndex:10 creates an isolated stacking context.
        Any element outside it (even with z-index:9999) paints relative
        to the root, so z-index:199 outside > z-index:10 (the wrapper),
        which was causing the backdrop to cover the entire wrapper including
        the sidebar. Now both backdrop (z:199) and sidebar (z:200) share
        the same stacking context and stack correctly.
      */}
      <div style={{ display: 'flex', width: '100%', height: '100%', position: 'relative', zIndex: 10 }}>
        {mobileNavOpen && (
          <div className="sidebar-backdrop" onClick={closeMobileNav} />
        )}
        <Sidebar isOpen={mobileNavOpen} onClose={closeMobileNav} />
        <div className="main-content">
          <TopBar onMenuToggle={toggleMobileNav} />
          <main className="page-content" style={{ background: 'transparent' }}>
            <div key={location.pathname} className="page-transition">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
      {state.addPatientModalOpen && <AddPatientModal />}
    </div>
  );
}
