import React, { useEffect, useState } from 'react';
import { NotificationCategory, NotificationPreferenceDto } from '@taskflow/contracts';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiFetch } from '../lib/api';

export const SettingsPage: React.FC = () => {
  const { user, refreshUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();

  const [displayName, setDisplayName] = useState(user?.profile.displayName || '');
  const [bio, setBio] = useState(user?.profile.bio || '');
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferenceDto[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(user?.profile.displayName || '');
    setBio(user?.profile.bio || '');
  }, [user]);

  useEffect(() => {
    apiFetch<NotificationPreferenceDto[]>('/notification-preferences')
      .then((res) => setNotifPrefs(res.data))
      .catch(() => setNotifPrefs([]));
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setMessage(null);
    setError(null);
    try {
      await apiFetch('/account/me', {
        method: 'PATCH',
        body: JSON.stringify({ displayName, bio: bio || null }),
      });
      await refreshUser();
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleNotifPref = async (category: NotificationCategory, enabled: boolean) => {
    setError(null);
    try {
      const res = await apiFetch<NotificationPreferenceDto>('/notification-preferences', {
        method: 'PATCH',
        body: JSON.stringify({ category, enabled }),
      });
      setNotifPrefs((prev) =>
        prev.map((p) => (p.category === category ? res.data : p))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update preference');
    }
  };

  const handleDeleteAccount = async () => {
    if (
      !window.confirm(
        'Are you sure you want to close your account? Deletion is blocked if you still have unresolved created tasks or active assignments.'
      )
    ) {
      return;
    }
    setError(null);
    try {
      await apiFetch('/account/me', { method: 'DELETE' });
      await logout();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account deletion blocked');
    }
  };

  return (
    <div className="pt-5 pb-12 space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Manage your profile, appearance, notification preferences, and account lifecycle.
        </p>
      </div>

      {message && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs">
          {error}
        </div>
      )}

      {/* Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Display Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Email (Verified)
            </label>
            <input
              type="text"
              disabled
              value={user?.email || ''}
              className="w-full h-9 px-3 rounded-lg bg-slate-100 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 text-sm text-slate-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Bio
          </label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs"
        >
          {savingProfile ? 'Saving...' : 'Save Profile'}
        </button>
      </form>

      {/* Theme */}
      <section className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Appearance</h2>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`px-4 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
              theme === 'light'
                ? 'bg-sky-500/15 border-sky-500 text-sky-700'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">light_mode</span>
            Light Mode
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`px-4 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
              theme === 'dark'
                ? 'bg-sky-500/15 border-sky-500 text-sky-300'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">dark_mode</span>
            Dark Mode
          </button>
        </div>
      </section>

      {/* Notification Preferences (Rules 99-100) */}
      <section className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-5 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Notification Categories
          </h2>
          <p className="text-xs text-slate-500">
            Disabled categories never deliver notifications, even for critical events.
          </p>
        </div>
        <div className="space-y-2">
          {notifPrefs.map((pref) => (
            <label
              key={pref.category}
              className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-sky-400/10 cursor-pointer"
            >
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {pref.category.replace('_', ' ')}
              </span>
              <input
                type="checkbox"
                checked={pref.enabled}
                onChange={(e) => void handleToggleNotifPref(pref.category, e.target.checked)}
                className="rounded border-slate-300 text-sky-500"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Account Lifecycle */}
      <section className="rounded-xl bg-white dark:bg-slate-900/50 border border-rose-500/20 p-5 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-sm font-semibold text-rose-600 dark:text-rose-400">
            Close Account
          </h2>
          <p className="text-xs text-slate-500">
            Blocked while you have unresolved created tasks or active assignments (Phase 0 Rules 16, 50).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleDeleteAccount()}
          className="px-4 py-2 rounded-lg border border-rose-500/40 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 text-xs font-semibold"
        >
          Delete Account
        </button>
      </section>
    </div>
  );
};
