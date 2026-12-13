import React from 'react';
import { useAuth } from '../context/AuthContext';

export interface NavItem {
  id: string;
  label: string;
  icon: string;
  badge?: number;
  category: 'tasks' | 'collab' | 'system';
}

interface SidebarProps {
  activePath: string;
  onSelectPath: (path: string) => void;
  onOpenCreateTask: () => void;
  unreadNotificationsCount: number;
  pendingReviewsCount: number;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePath,
  onSelectPath,
  onOpenCreateTask,
  unreadNotificationsCount,
  pendingReviewsCount,
  isMobileOpen,
  onCloseMobile,
}) => {
  const { user, logout } = useAuth();

  const navItems: NavItem[] = [
    { id: 'my-tasks', label: 'My Tasks', icon: 'check_circle', category: 'tasks' },
    { id: 'assigned-to-me', label: 'Assigned to Me', icon: 'assignment_ind', category: 'tasks' },
    { id: 'created-by-me', label: 'Created by Me', icon: 'post_add', category: 'tasks' },
    {
      id: 'submissions-and-reviews',
      label: 'Submissions & Review',
      icon: 'rule',
      badge: pendingReviewsCount > 0 ? pendingReviewsCount : undefined,
      category: 'tasks',
    },
    { id: 'contacts', label: 'Contacts', icon: 'group', category: 'collab' },
    { id: 'messages', label: 'Messages', icon: 'chat_bubble_outline', category: 'collab' },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: 'notifications',
      badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined,
      category: 'system',
    },
    { id: 'activity-history', label: 'Activity History', icon: 'history', category: 'system' },
    { id: 'settings', label: 'Settings', icon: 'settings', category: 'system' },
  ];

  const handleNav = (id: string) => {
    onSelectPath(id);
    onCloseMobile();
  };

  const renderSection = (title: string, category: NavItem['category']) => (
    <>
      <div className="px-space-md pt-space-md pb-space-xs text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
        {title}
      </div>
      {navItems
        .filter((item) => item.category === category)
        .map((item) => {
          const isActive = activePath === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center justify-between px-space-md py-2 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-sky-500/15 border border-sky-400/30 text-sky-700 dark:text-sky-300 shadow-sm dark:shadow-[0_0_15px_rgba(56,189,248,0.15)]'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-sky-500/10 hover:text-slate-900 dark:hover:text-sky-200 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-space-md min-w-0">
                <span
                  className={`material-symbols-outlined text-[20px] ${
                    isActive ? 'text-sky-600 dark:text-sky-300' : 'text-slate-400'
                  }`}
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge !== undefined && (
                <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
    </>
  );

  const sidebarContent = (
    <aside className="h-full w-64 bg-white/95 dark:bg-[#0c1524]/95 backdrop-blur-xl border-r border-slate-200 dark:border-sky-400/10 shadow-[4px_0_24px_rgba(0,0,0,0.03)] dark:shadow-[4px_0_24px_rgba(0,0,0,0.4)] flex flex-col justify-between select-none transition-colors">
      <div className="flex flex-col min-h-0 flex-1">
        {/* Top Brand Logo -> returns to Dashboard */}
        <div className="h-14 px-gutter flex items-center justify-between border-b border-slate-200 dark:border-sky-400/10 shrink-0">
          <button
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-space-sm text-left group"
          >
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 dark:bg-sky-500/20 border border-sky-500/30 dark:border-sky-400/30 shadow-[0_0_12px_rgba(56,189,248,0.2)] flex items-center justify-center">
              <span className="material-symbols-outlined text-sky-600 dark:text-sky-300 text-[20px]">
                stacked_line_chart
              </span>
            </div>
            <span className="font-semibold text-slate-900 dark:text-white tracking-tight text-base group-hover:text-sky-600 dark:group-hover:text-sky-300 transition-colors">
              TaskFlow
            </span>
          </button>

          <button
            onClick={() => handleNav('dashboard')}
            title="Home Dashboard"
            className={`px-2 py-1 rounded-md text-xs font-medium transition-colors ${
              activePath === 'dashboard'
                ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            Home
          </button>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 overflow-y-auto px-gutter-sm py-space-xs space-y-0.5">
          {renderSection('Tasks', 'tasks')}
          {renderSection('Collaboration', 'collab')}
          {renderSection('System', 'system')}

          {/* Create Task CTA placed directly below Settings with exact prominent sky styling */}
          <div className="pt-4 pb-2 px-1">
            <button
              onClick={() => {
                onCloseMobile();
                onOpenCreateTask();
              }}
              className="w-full h-[38px] px-space-md rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold flex items-center justify-center gap-space-xs shadow-[0_0_15px_rgba(56,189,248,0.35)] transition-all active:scale-95"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>Create Task</span>
            </button>
          </div>
        </nav>
      </div>

      {/* User profile & Sign Out footer */}
      <div className="p-gutter-sm border-t border-slate-200 dark:border-sky-400/10 shrink-0">
        <div className="p-space-sm rounded-xl bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200 dark:border-sky-400/10 flex items-center justify-between gap-2">
          <button
            onClick={() => handleNav('settings')}
            className="flex items-center gap-space-sm min-w-0 text-left flex-1"
          >
            <div className="w-8 h-8 rounded-full bg-sky-500/20 border border-sky-500/30 dark:border-sky-400/30 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-sky-600 dark:text-sky-300 text-[18px]">
                person
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate leading-tight">
                {user?.profile.displayName || 'TaskFlow User'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user?.email}
              </p>
            </div>
          </button>
          <button
            onClick={() => void logout()}
            title="Sign Out"
            className="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg hover:bg-rose-500/10 transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop permanent sidebar */}
      <div className="hidden lg:block fixed left-0 top-0 h-full z-50">{sidebarContent}</div>

      {/* Responsive mobile/tablet drawer */}
      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
