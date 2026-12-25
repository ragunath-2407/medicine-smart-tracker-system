import React, { useState } from 'react';
import { PageId } from './types/meditrack';
import { MediTrackProvider } from './context/MediTrackContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SidebarLayout } from './components/SidebarLayout';
import { ToastStack } from './components/StatusPrimitives';
import { HomePage } from './pages/HomePage';
import { LiveDashboardPage } from './pages/LiveDashboardPage';
import { RemindersPage } from './pages/RemindersPage';
import { RfidPage } from './pages/RfidPage';
import { HardwareMonitoringPage } from './pages/HardwareMonitoringPage';
import { EventHistoryPage } from './pages/EventHistoryPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import {
  AboutProjectPage,
  CircuitDiagramPage,
  ComponentsPage,
  ProjectObjectivesPage,
  ProjectOverviewPage,
  SystemArchitecturePage,
  WorkingPrinciplePage,
} from './pages/AcademicPages';

function MediTrackApp() {
  const [activePage, setActivePage] = useState<PageId>('home');

  const renderPage = () => {
    switch (activePage) {
      case 'home':
        return <HomePage onNavigate={setActivePage} />;
      case 'dashboard':
        return <LiveDashboardPage onNavigate={setActivePage} />;
      case 'reminders':
        return <RemindersPage />;
      case 'rfid':
        return <RfidPage />;
      case 'monitoring':
        return <HardwareMonitoringPage />;
      case 'history':
        return <EventHistoryPage />;
      case 'admin':
        return <AdminSettingsPage onNavigate={setActivePage} />;
      case 'overview':
        return <ProjectOverviewPage />;
      case 'objectives':
        return <ProjectObjectivesPage />;
      case 'components':
        return <ComponentsPage />;
      case 'architecture':
        return <SystemArchitecturePage />;
      case 'working':
        return <WorkingPrinciplePage />;
      case 'circuit':
        return <CircuitDiagramPage />;
      case 'about':
        return <AboutProjectPage />;
      default:
        return <HomePage onNavigate={setActivePage} />;
    }
  };

  return (
    <SidebarLayout activePage={activePage} onNavigate={setActivePage}>
      {renderPage()}
    </SidebarLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MediTrackProvider>
        <MediTrackApp />
        <ToastStack />
      </MediTrackProvider>
    </ErrorBoundary>
  );
}
