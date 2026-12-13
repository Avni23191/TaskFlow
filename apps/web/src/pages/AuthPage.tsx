import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiFetch, ApiClientError } from '../lib/api';

type AuthTab = 'login' | 'register' | 'verify' | 'reset';

const DEV_ACCOUNTS = [
  { email: 'alex@taskflow.local', name: 'Alex Vance', role: 'Creator & Lead' },
  { email: 'elena@taskflow.local', name: 'Elena Rostova', role: 'Designer' },
  { email: 'marcus@taskflow.local', name: 'Marcus Chen', role: 'Infra Engineer' },
  { email: 'priya@taskflow.local', name: 'Priya Nair', role: 'QA Lead' },
];

export const AuthPage: React.FC = () => {
  const { login, register, verifyEmail, resendOtp } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetRequested, setResetRequested] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [devResetHint, setDevResetHint] = useState<string | null>(null);

  const resetMessages = () => {
    setError(null);
    setSuccessMsg(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      await login(email, password);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'EMAIL_NOT_VERIFIED') {
        setError('Your email is not verified yet. Enter the 6-digit OTP sent to your inbox or resend a new OTP.');
        setTab('verify');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleQuickLogin = async (accEmail: string) => {
    resetMessages();
    setBusy(true);
    try {
      await login(accEmail, 'TaskFlow123!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quick sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await register(email, password, displayName);
      setEmail(res.email || email);
      setOtp('');
      setSuccessMsg(res.message);
      setTab('verify');
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'EMAIL_NOT_VERIFIED') {
        setError(err.message);
        setTab('verify');
      } else if (err instanceof ApiClientError && err.details?.length) {
        setError(err.details.map((d) => d.message).join(' • '));
      } else {
        setError(err instanceof Error ? err.message : 'Registration failed');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const msg = await verifyEmail(email, otp);
      setSuccessMsg(msg);
      setOtp('');
      setTab('login');
    } catch (err) {
      if (err instanceof ApiClientError && err.details?.length) {
        setError(err.details.map((d) => d.message).join(' • '));
      } else {
        setError(err instanceof Error ? err.message : 'OTP verification failed');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (!email.trim()) {
      setError('Enter your email address above before requesting a new OTP.');
      return;
    }
    resetMessages();
    setBusy(true);
    try {
      const msg = await resendOtp(email);
      setOtp('');
      setSuccessMsg(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend OTP');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string; devResetToken?: string }>(
        '/account/password-reset',
        {
          method: 'POST',
          body: JSON.stringify({ email }),
        }
      );
      setSuccessMsg(res.data.message);
      if (res.data.devResetToken) {
        setDevResetHint(res.data.devResetToken);
        setResetToken(res.data.devResetToken);
      }
      setResetRequested(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset request failed');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>('/account/password-reset/confirm', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      setSuccessMsg(res.data.message);
      setResetRequested(false);
      setDevResetHint(null);
      setTab('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#080e1a] text-slate-800 dark:text-slate-100 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Subtle Glacier ambient glow */}
      <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none" />

      <button
        onClick={toggleTheme}
        className="fixed top-4 right-4 w-9 h-9 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-sky-400/20 text-slate-600 dark:text-slate-300"
        title="Toggle light/dark mode"
      >
        <span className="material-symbols-outlined text-[20px]">
          {theme === 'dark' ? 'light_mode' : 'dark_mode'}
        </span>
      </button>

      <div className="w-full max-w-md space-y-5 relative z-10">
        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-sky-500/15 border border-sky-400/30 shadow-[0_0_20px_rgba(56,189,248,0.2)]">
            <span className="material-symbols-outlined text-sky-500 text-[28px]">
              stacked_line_chart
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            TaskFlow
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Collaborative task management & structured review workflows
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl bg-white dark:bg-slate-900/70 backdrop-blur-xl border border-slate-200 dark:border-sky-400/15 p-6 shadow-xl">
          {/* Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/10 mb-5 text-xs font-semibold">
            {(['login', 'register', 'verify'] as AuthTab[]).map((t) => (
              <button
                key={t}
                onClick={() => {
                  resetMessages();
                  setTab(t);
                }}
                className={`py-1.5 rounded-md transition-all ${
                  tab === t
                    ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {t === 'login' ? 'Sign In' : t === 'register' ? 'Sign Up' : 'Verify OTP'}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs space-y-1">
              <p>{successMsg}</p>
              {devResetHint && (
                <p className="font-mono text-[11px] break-all opacity-90">
                  Dev Reset Token: {devResetHint}
                </p>
              )}
            </div>
          )}

          {tab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm focus:outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setTab('reset');
                    }}
                    className="text-xs text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm focus:outline-none focus:border-sky-400"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full h-10 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm shadow-[0_0_15px_rgba(56,189,248,0.3)] transition-all"
              >
                {busy ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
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
                  placeholder="Alex Vance"
                  className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm focus:outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Email Address (We will send a 6-digit OTP here)
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm focus:outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Password (min 8 chars, upper, lower, number)
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="TaskFlow123!"
                  className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm focus:outline-none focus:border-sky-400"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full h-10 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm shadow-[0_0_15px_rgba(56,189,248,0.3)] transition-all"
              >
                {busy ? 'Sending OTP...' : 'Sign Up & Send OTP'}
              </button>
            </form>
          )}

          {tab === 'verify' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Enter the <strong>6-digit OTP</strong> sent to your email address to authorize your account. (Expires in 10 minutes.)
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  6-Digit OTP Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full h-12 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-center text-xl tracking-[0.4em] font-mono font-bold focus:outline-none focus:border-sky-400"
                />
              </div>

              <button
                type="submit"
                disabled={busy || otp.length !== 6}
                className="w-full h-10 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm shadow-[0_0_15px_rgba(56,189,248,0.3)] transition-all"
              >
                {busy ? 'Verifying OTP...' : 'Verify & Authorize Account'}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Didn&apos;t receive the code?
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleResendOtp()}
                  className="font-semibold text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50"
                >
                  Resend OTP
                </button>
              </div>
            </form>
          )}

          {tab === 'reset' && (
            <div className="space-y-4">
              {!resetRequested ? (
                <form onSubmit={handleRequestReset} className="space-y-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Enter your account email to generate a single-use password reset token.
                  </p>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-10 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
                  >
                    {busy ? 'Requesting...' : 'Send Reset Token'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleConfirmReset} className="space-y-4">
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Reset token"
                    className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm font-mono"
                  />
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password"
                    className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-10 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
                  >
                    {busy ? 'Updating...' : 'Reset Password'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Seeded Development Accounts Helper (hidden in production builds) */}
        {import.meta.env.DEV && (
          <div className="rounded-xl bg-white/80 dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-4 space-y-2.5">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-sky-500">group</span>
              Quick Sign-In (Seeded PostgreSQL Accounts)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEV_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleQuickLogin(acc.email)}
                  className="p-2 rounded-lg bg-slate-100/80 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/15 hover:border-sky-400/50 text-left transition-all"
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {acc.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {acc.role}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
