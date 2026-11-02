import React, { useEffect, useState } from 'react';

interface ApiHealthData {
  status: string;
  uptimeSeconds: number;
  environment: string;
}

interface ApiReadyData {
  status: string;
  database: {
    status: string;
    latencyMs?: number;
    message?: string;
  };
}

export const ApiStatusBanner: React.FC = () => {
  const [health, setHealth] = useState<ApiHealthData | null>(null);
  const [ready, setReady] = useState<ApiReadyData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const checkStatus = async () => {
    setLoading(true);
    try {
      const healthRes = await fetch('/api/v1/health');
      if (healthRes.ok) {
        const healthData = await healthRes.json();
        setHealth(healthData);
      } else {
        setError(`Backend returned HTTP ${healthRes.status}`);
      }

      const readyRes = await fetch('/api/v1/ready');
      const readyData = await readyRes.json();
      setReady(readyData);
      setError(null);
    } catch (err) {
      setError('Backend API is not reachable on http://localhost:4000');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkStatus();
    const interval = setInterval(checkStatus, 15000); // Check every 15s
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-sky-400/20 text-xs">
      <div className="flex items-center gap-1.5">
        <span
          className={`w-2 h-2 rounded-full ${
            health && health.status === 'ok'
              ? 'bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]'
              : 'bg-rose-500 shadow-[0_0_8px_#ef4444]'
          }`}
        />
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          API: {loading ? 'Checking...' : health?.status === 'ok' ? 'Online' : 'Offline'}
        </span>
      </div>

      <span className="text-slate-300 dark:text-slate-700">•</span>

      <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
        <span>PostgreSQL:</span>
        <span
          className={`font-medium ${
            ready?.database?.status === 'connected'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-amber-600 dark:text-amber-400'
          }`}
          title={error || undefined}
        >
          {ready?.database?.status === 'connected'
            ? `Connected (${ready.database.latencyMs}ms)`
            : ready?.database?.status === 'disconnected'
            ? 'Awaiting Docker / Service'
            : error || 'Standby'}
        </span>
      </div>

      <button
        onClick={checkStatus}
        className="ml-auto text-slate-400 hover:text-sky-500 transition-colors"
        title="Refresh API & Database Status"
      >
        <span className="material-symbols-outlined text-[16px]">refresh</span>
      </button>
    </div>
  );
};
