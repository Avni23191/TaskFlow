import React from 'react';
import { useTheme } from '../context/ThemeContext';

export interface NavItem {
  id: string;
  label: string;
  icon: string;
  badge?: number | string;
  category: 'tasks' | 'collab' | 'system';
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid_view', category: 'tasks' },
  { id: 'my-tasks', label: 'My Tasks', icon: 'check_circle', category: 'tasks' },
  { id: 'created-by-me', label: 'Created by Me', icon: 'post_add', category: 'tasks' },
  { id: 'assigned-to-me', label: 'Assigned to Me', icon: 'assignment_ind', category: 'tasks' },
  { id: 'submissions-and-reviews', label: 'Submissions & Reviews', icon: 'rule', category: 'tasks' },
  { id: 'contacts', label: 'Contacts', icon: 'group', category: 'collab' },
  { id: 'messages', label: 'Messages', icon: 'chat_bubble_outline', badge: 3, category: 'collab' },
  { id: 'notifications', label: 'Notifications', icon: 'notifications', badge: 2, category: 'collab' },
  { id: 'activity-history', label: 'Activity History', icon: 'history', category: 'collab' },
  { id: 'settings', label: 'Settings', icon: 'settings', category: 'system' },
];

interface SidebarProps {
  activePath: string;
  onSelectPath: (path: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activePath, onSelectPath }) => {
  const { theme, setTheme } = useTheme();

  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-white/95 dark:bg-[#0c1524]/90 backdrop-blur-xl border-r border-slate-200 dark:border-sky-400/10 shadow-[4px_0_24px_rgba(0,0,0,0.03)] dark:shadow-[4px_0_24px_rgba(0,0,0,0.4)] z-50 flex flex-col justify-between select-none transition-colors">
      <div className="flex flex-col min-h-0 flex-1">
        {/* Top Logo and Title */}
        <div className="h-14 px-gutter flex items-center justify-between border-b border-slate-200 dark:border-sky-400/10">
          <div className="flex items-center gap-space-sm cursor-pointer" onClick={() => onSelectPath('dashboard')}>
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 dark:bg-sky-500/20 border border-sky-500/30 dark:border-sky-400/30 shadow-[0_0_12px_rgba(56,189,248,0.2)] flex items-center justify-center">
              <span className="material-symbols-outlined text-sky-600 dark:text-sky-300 text-[20px]">
                stacked_line_chart
              </span>
            </div>
            <span className="font-semibold text-slate-900 dark:text-white tracking-tight text-base">
              TaskFlow
            </span>
          </div>
          <button
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-sky-500/10 hover:text-sky-600 dark:hover:text-sky-300 transition-colors"
            title="Collapse sidebar"
          >
            <span className="material-symbols-outlined text-[18px]">menu_open</span>
          </button>
        </div>

        {/* Workspace Selector Button */}
        <div className="px-gutter-sm my-space-xs">
          <button className="w-full flex items-center justify-between px-space-md py-space-xs rounded-lg bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-sky-400/10 hover:border-sky-400/30 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-all text-left">
            <div className="flex items-center gap-space-sm min-w-0">
              <div className="w-5 h-5 rounded bg-sky-500 text-slate-950 font-bold flex items-center justify-center text-xs shadow-[0_0_8px_rgba(56,189,248,0.4)]">
                P
              </div>
              <div className="truncate">
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate leading-none">
                  Product Studio
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  12 members
                </p>
              </div>
            </div>
            <span className="material-symbols-outlined text-slate-400 text-[18px]">unfold_more</span>
          </button>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 overflow-y-auto px-gutter-sm py-space-xs space-y-1">
          {/* Section: Tasks */}
          <div className="px-space-md py-space-xs text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Tasks
          </div>
          {navItems
            .filter((item) => item.category === 'tasks')
            .map((item) => {
              const isActive = activePath === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectPath(item.id)}
                  className={`w-full flex items-center justify-between px-space-md py-space-xs rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-sky-500/15 border border-sky-400/30 text-sky-700 dark:text-sky-300 shadow-sm dark:shadow-[0_0_15px_rgba(56,189,248,0.15)]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-sky-500/10 hover:text-slate-900 dark:hover:text-sky-200'
                  }`}
                >
                  <div className="flex items-center gap-space-md">
                    <span
                      className={`material-symbols-outlined text-[20px] ${
                        isActive ? 'text-sky-600 dark:text-sky-300' : 'text-slate-400'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

          {/* Section: Collaboration */}
          <div className="px-space-md pt-space-md pb-space-xs text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Collaboration
          </div>
          {navItems
            .filter((item) => item.category === 'collab')
            .map((item) => {
              const isActive = activePath === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectPath(item.id)}
                  className={`w-full flex items-center justify-between px-space-md py-space-xs rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-sky-500/15 border border-sky-400/30 text-sky-700 dark:text-sky-300 shadow-sm dark:shadow-[0_0_15px_rgba(56,189,248,0.15)]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-sky-500/10 hover:text-slate-900 dark:hover:text-sky-200'
                  }`}
                >
                  <div className="flex items-center gap-space-md">
                    <span
                      className={`material-symbols-outlined text-[20px] ${
                        isActive ? 'text-sky-600 dark:text-sky-300' : 'text-slate-400'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

          {/* Section: System */}
          <div className="px-space-md pt-space-md pb-space-xs text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            System
          </div>
          {navItems
            .filter((item) => item.category === 'system')
            .map((item) => {
              const isActive = activePath === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectPath(item.id)}
                  className={`w-full flex items-center justify-between px-space-md py-space-xs rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-sky-500/15 border border-sky-400/30 text-sky-700 dark:text-sky-300 shadow-sm dark:shadow-[0_0_15px_rgba(56,189,248,0.15)]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-sky-500/10 hover:text-slate-900 dark:hover:text-sky-200'
                  }`}
                >
                  <div className="flex items-center gap-space-md">
                    <span
                      className={`material-symbols-outlined text-[20px] ${
                        isActive ? 'text-sky-600 dark:text-sky-300' : 'text-slate-400'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </div>
                </button>
              );
            })}

          {/* Sidebar Theme Selector */}
          <div className="px-space-md pt-space-sm pb-space-xs">
            <div className="p-1 rounded-lg bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-sky-400/10 flex items-center gap-1">
              <button
                onClick={() => setTheme('light')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2 rounded-md text-xs font-medium transition-all ${
                  theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">light_mode</span>
                <span>Light</span>
              </button>
              <button
                onClick={() => setTheme('dark')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2 rounded-md text-xs font-medium transition-all ${
                  theme === 'dark'
                    ? 'bg-slate-800 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">dark_mode</span>
                <span>Dark</span>
              </button>
            </div>
          </div>
        </nav>
      </div>

      {/* User profile footer */}
      <div className="p-gutter-sm border-t border-slate-200 dark:border-sky-400/10">
        <div className="p-space-sm rounded-xl bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200 dark:border-sky-400/10 flex items-center justify-between">
          <div className="flex items-center gap-space-sm min-w-0">
            <div className="w-8 h-8 rounded-full bg-sky-500/20 border border-sky-500/30 dark:border-sky-400/30 flex items-center justify-center shrink-0 shadow-[0_0_8px_rgba(56,189,248,0.2)]">
              <span className="material-symbols-outlined text-sky-600 dark:text-sky-300 text-[18px]">
                person
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate leading-tight">
                Alex Vance
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Product Lead
              </p>
            </div>
          </div>
          <button className="text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 p-1 rounded transition-colors">
            <span className="material-symbols-outlined text-[18px]">more_vert</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
