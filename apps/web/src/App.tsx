import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DashboardSummaryDto } from '@taskflow/contracts';
import { useAuth } from './context/AuthContext';
import { apiFetch } from './lib/api';
import { AuthPage } from './pages/AuthPage';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { CreateTaskModal } from './components/CreateTaskModal';
import { TaskDetailModal } from './components/TaskDetailModal';
import { DashboardPage } from './pages/DashboardPage';
import { TasksPage } from './pages/TasksPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { ContactsPage } from './pages/ContactsPage';
import { MessagesPage } from './pages/MessagesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ActivityPage } from './pages/ActivityPage';
import { SettingsPage } from './pages/SettingsPage';

const NON_DASHBOARD_PATHS = new Set([
  'my-tasks',
  'assigned-to-me',
  'created-by-me',
  'submissions-and-reviews',
  'contacts',
  'messages',
  'notifications',
  'activity-history',
  'settings',
]);

export const App: React.FC = () => {
  const { user, loading } = useAuth();
  const [activePath, setActivePath] = useState<string>('dashboard');
  const activePathRef = useRef(activePath);
  activePathRef.current = activePath;
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [pendingReviewsCount, setPendingReviewsCount] = useState(0);

  const refreshBadges = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<DashboardSummaryDto>('/dashboard/summary');
      setUnreadNotificationsCount(res.data.unreadNotificationsCount);
      setPendingReviewsCount(res.data.pendingReviewsCount);
    } catch {
      // ignore badge polling error
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    // When DashboardPage is active, it already fetches /dashboard/summary and syncs badges
    if (!NON_DASHBOARD_PATHS.has(activePathRef.current)) return;
    void refreshBadges();
  }, [user, refreshBadges, refreshTrigger]);

  const handleDashboardSummaryLoaded = useCallback((summary: DashboardSummaryDto) => {
    setUnreadNotificationsCount(summary.unreadNotificationsCount);
    setPendingReviewsCount(summary.pendingReviewsCount);
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshTrigger((n) => n + 1);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#080e1a] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Loading TaskFlow...
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  const renderPage = () => {
    switch (activePath) {
      case 'dashboard':
        return (
          <DashboardPage
            refreshTrigger={refreshTrigger}
            onNavigate={setActivePath}
            onOpenTaskDetail={setSelectedTaskId}
            onDataChanged={triggerRefresh}
            onSummaryLoaded={handleDashboardSummaryLoaded}
          />
        );
      case 'my-tasks':
        return (
          <TasksPage
            mode="all"
            refreshTrigger={refreshTrigger}
            onOpenCreateTask={() => setShowCreateModal(true)}
            onOpenTaskDetail={setSelectedTaskId}
            onDataChanged={triggerRefresh}
          />
        );
      case 'assigned-to-me':
        return (
          <TasksPage
            mode="assigned"
            refreshTrigger={refreshTrigger}
            onOpenCreateTask={() => setShowCreateModal(true)}
            onOpenTaskDetail={setSelectedTaskId}
            onDataChanged={triggerRefresh}
          />
        );
      case 'created-by-me':
        return (
          <TasksPage
            mode="created"
            refreshTrigger={refreshTrigger}
            onOpenCreateTask={() => setShowCreateModal(true)}
            onOpenTaskDetail={setSelectedTaskId}
            onDataChanged={triggerRefresh}
          />
        );
      case 'submissions-and-reviews':
        return (
          <ReviewsPage
            refreshTrigger={refreshTrigger}
            onOpenTaskDetail={setSelectedTaskId}
            onDataChanged={triggerRefresh}
          />
        );
      case 'contacts':
        return (
          <ContactsPage
            refreshTrigger={refreshTrigger}
            onStartConversation={(convId) => {
              setSelectedConversationId(convId);
              setActivePath('messages');
            }}
            onDataChanged={triggerRefresh}
          />
        );
      case 'messages':
        return (
          <MessagesPage
            initialConversationId={selectedConversationId}
            refreshTrigger={refreshTrigger}
          />
        );
      case 'notifications':
        return (
          <NotificationsPage
            refreshTrigger={refreshTrigger}
            onOpenTaskDetail={setSelectedTaskId}
            onDataChanged={triggerRefresh}
          />
        );
      case 'activity-history':
        return (
          <ActivityPage
            refreshTrigger={refreshTrigger}
            onOpenTaskDetail={setSelectedTaskId}
          />
        );
      case 'settings':
        return <SettingsPage />;
      default:
        return (
          <DashboardPage
            refreshTrigger={refreshTrigger}
            onNavigate={setActivePath}
            onOpenTaskDetail={setSelectedTaskId}
            onDataChanged={triggerRefresh}
            onSummaryLoaded={handleDashboardSummaryLoaded}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#080e1a] text-slate-800 dark:text-slate-100 flex transition-colors duration-200">
      <Sidebar
        activePath={activePath}
        onSelectPath={setActivePath}
        onOpenCreateTask={() => setShowCreateModal(true)}
        unreadNotificationsCount={unreadNotificationsCount}
        pendingReviewsCount={pendingReviewsCount}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      <div className="lg:pl-64 flex-1 flex flex-col min-w-0">
        <Header
          currentSection={activePath}
          unreadNotificationsCount={unreadNotificationsCount}
          onNavigate={setActivePath}
          onToggleMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        <main className="w-full pt-14 px-4 lg:px-gutter min-h-screen">
          <div className="max-w-6xl mx-auto">{renderPage()}</div>
        </main>
      </div>

      <CreateTaskModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={() => {
          triggerRefresh();
          if (activePath === 'dashboard') {
            setActivePath('created-by-me');
          }
        }}
      />

      <TaskDetailModal
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        onChanged={triggerRefresh}
      />
    </div>
  );
};
