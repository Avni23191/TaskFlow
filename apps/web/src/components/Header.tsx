import React from 'react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

interface HeaderProps {
  currentSection: string;
  unreadNotificationsCount: number;
  onNavigate: (path: string) => void;
  onToggleMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentSection,
  unreadNotificationsCount,
  onNavigate,
  onToggleMobileMenu,
}) => {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();

  const initials = (user?.profile.displayName || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="fixed top-0 left-0 lg:left-64 right-0 h-14 bg-white/85 dark:bg-[#080e1a]/85 backdrop-blur-xl border-b border-slate-200 dark:border-sky-400/10 z-40 px-4 lg:px-gutter flex items-center justify-between gap-4 transition-colors">
      {/* Left: Mobile menu toggle + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-sky-500/10 border border-slate-200 dark:border-sky-400/20"
        >
          <span className="material-symbols-outlined text-[20px]">menu</span>
        </button>

        <div className="flex items-center gap-space-xs text-slate-500 dark:text-slate-400 text-sm">
          <button
            onClick={() => onNavigate('dashboard')}
            className="hover:text-sky-600 dark:hover:text-sky-300 transition-colors"
          >
            Workspace
          </button>
          <span className="material-symbols-outlined text-[16px] text-slate-400 dark:text-slate-600">
            chevron_right
          </span>
          <span className="text-slate-900 dark:text-white font-semibold truncate capitalize">
            {currentSection.replace(/-/g, ' ')}
          </span>
        </div>
      </div>

      {/* Top-Right Header: ONLY Light/Dark toggle, Notifications icon, and Profile Picture */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          onClick={toggleTheme}
          aria-label="Toggle theme mode"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-sky-500/10 hover:text-sky-600 dark:hover:text-sky-300 border border-slate-200 dark:border-sky-400/20 transition-all"
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          <span className="material-symbols-outlined text-[20px]">
            {theme === 'dark' ? 'light_mode' : 'dark_mode'}
          </span>
        </button>

        <button
          onClick={() => onNavigate('notifications')}
          aria-label="Open notifications"
          className="relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-sky-500/10 hover:text-sky-600 dark:hover:text-sky-300 border border-slate-200 dark:border-sky-400/20 transition-all"
          title="Notifications"
        >
          <span className="material-symbols-outlined text-[20px]">notifications</span>
          {unreadNotificationsCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-[0_0_8px_rgba(244,63,94,0.6)]">
              {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => onNavigate('settings')}
          aria-label="Profile & Settings"
          title={user?.profile.displayName || 'Profile & Settings'}
          className="w-9 h-9 rounded-full bg-sky-500/20 border border-sky-500/40 dark:border-sky-400/40 flex items-center justify-center text-xs font-bold text-sky-700 dark:text-sky-200 hover:ring-2 hover:ring-sky-400/40 transition-all"
        >
          {initials}
        </button>
      </div>
    </header>
  );
};
