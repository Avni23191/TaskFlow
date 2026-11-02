import React from 'react';
import { useTheme } from '../context/ThemeContext';

interface HeaderProps {
  currentSection: string;
  onOpenCreateTask?: () => void;
  unreadNotificationsCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  currentSection,
  onOpenCreateTask,
  unreadNotificationsCount = 2,
}) => {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="fixed top-0 left-64 right-0 h-14 bg-white/80 dark:bg-[#080e1a]/80 backdrop-blur-xl border-b border-slate-200 dark:border-sky-400/10 z-40 px-gutter flex items-center justify-between gap-gutter transition-colors">
      {/* Breadcrumb */}
      <div className="flex items-center gap-space-md min-w-0">
        <div className="flex items-center gap-space-xs text-slate-500 dark:text-slate-400 text-sm">
          <span className="hover:text-sky-600 dark:hover:text-sky-300 transition-colors cursor-pointer">
            Workspace
          </span>
          <span className="material-symbols-outlined text-[16px] text-slate-400 dark:text-slate-600">
            chevron_right
          </span>
          <span className="text-slate-900 dark:text-white font-semibold truncate capitalize">
            {currentSection.replace(/-/g, ' ')}
          </span>
        </div>
      </div>

      {/* Global Search Bar */}
      <div className="flex-1 max-w-md mx-space-md">
        <div className="relative flex items-center">
          <span className="material-symbols-outlined absolute left-space-md text-slate-400 dark:text-slate-500 text-[18px]">
            search
          </span>
          <input
            type="text"
            placeholder="Search tasks, deliverables, contacts... (Press / to focus)"
            className="w-full h-[38px] pl-10 pr-space-md rounded-lg bg-slate-100/90 dark:bg-slate-900/60 border border-slate-200 dark:border-sky-400/15 text-slate-900 dark:text-slate-100 text-sm placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-400/50 focus:ring-1 focus:ring-sky-400/50 shadow-sm dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)] transition-all"
          />
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-space-md shrink-0">
        <button
          onClick={onOpenCreateTask}
          className="h-[38px] px-space-md rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold flex items-center gap-space-xs shadow-[0_0_15px_rgba(56,189,248,0.35)] transition-all active:scale-95"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>Create Task</span>
        </button>

        {/* Sun/Moon Toggle */}
        <button
          onClick={toggleTheme}
          aria-label="Toggle theme mode"
          className="relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-sky-500/10 hover:text-sky-600 dark:hover:text-sky-300 border border-slate-200 dark:border-sky-400/20 transition-all"
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          <span className="material-symbols-outlined text-[20px]">
            {theme === 'dark' ? 'light_mode' : 'dark_mode'}
          </span>
        </button>

        {/* Notifications Icon with Unread Badge */}
        <button
          className="relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-sky-500/10 hover:text-sky-600 dark:hover:text-sky-300 border border-slate-200 dark:border-sky-400/20 transition-all"
          title="Notification Center"
        >
          <span className="material-symbols-outlined text-[20px]">notifications</span>
          {unreadNotificationsCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.7)]" />
          )}
        </button>

        {/* User Avatar */}
        <div className="w-8 h-8 rounded-full bg-sky-500/20 border border-sky-500/30 dark:border-sky-400/30 flex items-center justify-center shadow-[0_0_8px_rgba(56,189,248,0.2)]">
          <span className="material-symbols-outlined text-sky-600 dark:text-sky-300 text-[18px]">
            person
          </span>
        </div>
      </div>
    </header>
  );
};
