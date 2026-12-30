import React, { useEffect, useState } from 'react';
import type { NavSection } from './types';
import { AppProvider, useApp } from './context/AppContext';
import { LoginView } from './components/LoginView';
import { AppShell } from './components/AppShell';
import { AdminDashboard } from './components/AdminDashboard';
import { StaffMobileDashboard } from './components/StaffMobileDashboard';
import { AttendanceView } from './components/AttendanceView';
import { LeaveView } from './components/LeaveView';
import { ExpenseView } from './components/ExpenseView';
import { PayrollView } from './components/PayrollView';
import { StaffDirectoryView } from './components/StaffDirectoryView';
import { SettingsView } from './components/SettingsView';
import { ReportsView } from './components/ReportsView';
import { ToastContainer } from './components/ToastContainer';

const AppRouter: React.FC = () => {
  const { currentUser } = useApp();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');

  // Ensure restricted sections redirect cleanly if switching down to Staff/Manager
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role !== 'admin' && activeSection === 'settings') {
      setActiveSection('dashboard');
    }
  }, [currentUser, activeSection]);

  if (!currentUser) {
    return (
      <>
        <LoginView />
        <ToastContainer />
      </>
    );
  }

  const renderContent = () => {
    switch (activeSection) {
      case 'dashboard':
        return currentUser.role === 'staff' ? (
          <StaffMobileDashboard onNavigate={setActiveSection} />
        ) : (
          <AdminDashboard onNavigate={setActiveSection} />
        );
      case 'attendance':
        return <AttendanceView />;
      case 'leave':
        return <LeaveView />;
      case 'expense':
        return <ExpenseView />;
      case 'payroll':
        return <PayrollView />;
      case 'directory':
        return <StaffDirectoryView />;
      case 'reports':
        return <ReportsView />;
      case 'settings':
        return currentUser.role === 'admin' ? <SettingsView /> : <AdminDashboard onNavigate={setActiveSection} />;
      default:
        return <AdminDashboard onNavigate={setActiveSection} />;
    }
  };

  return (
    <>
      <AppShell activeSection={activeSection} onSelectSection={setActiveSection}>
        {renderContent()}
      </AppShell>
      <ToastContainer />
    </>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}

export default App;
