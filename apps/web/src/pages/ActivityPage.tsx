import React, { useCallback, useEffect, useState } from 'react';
import { ActivityEventDto, PaginationMeta } from '@taskflow/contracts';
import { apiFetch } from '../lib/api';

interface ActivityPageProps {
  refreshTrigger: number;
  onOpenTaskDetail: (taskId: string) => void;
}

export const ActivityPage: React.FC<ActivityPageProps> = ({
  refreshTrigger,
  onOpenTaskDetail,
}) => {
  const [events, setEvents] = useState<ActivityEventDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<ActivityEventDto[]>(`/activity?page=${page}&pageSize=20`);
      setEvents(res.data);
      setMeta(res.meta || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load activity history');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity, refreshTrigger]);

  const formatLabel = (ev: ActivityEventDto) => {
    const taskTitle = (ev.metadata?.taskTitle as string) || '';
    const suffix = taskTitle ? ` on "${taskTitle}"` : '';
    return `${ev.eventType.replace(/_/g, ' ').toLowerCase()}${suffix}`;
  };

  return (
    <div className="pt-5 pb-12 space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Activity History</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Audit timeline filtered by your task and visibility permissions.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs">
          {error}
        </div>
      )}

      {loading && events.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading activity...</div>
      ) : events.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-sky-400/15 p-10 text-center text-sm text-slate-500">
          No activity history recorded for your visible tasks yet.
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 divide-y divide-slate-200 dark:divide-sky-400/10">
          {events.map((ev) => (
            <div key={ev.id} className="p-4 flex items-center justify-between gap-4">
              <div className="space-y-0.5 min-w-0">
                <p className="text-sm text-slate-800 dark:text-slate-200">
                  <strong className="text-slate-900 dark:text-white">{ev.actorName}</strong>{' '}
                  <span className="capitalize">{formatLabel(ev)}</span>
                </p>
                <p className="text-xs text-slate-400">
                  {new Date(ev.createdAt).toLocaleString()} • {ev.targetType}
                </p>
              </div>

              {ev.targetType === 'TASK' && (
                <button
                  onClick={() => onOpenTaskDetail(ev.targetId)}
                  className="px-3 py-1 rounded-lg border border-slate-200 dark:border-sky-400/20 text-xs font-medium shrink-0"
                >
                  View Task
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Page {meta.page} of {meta.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              disabled={!meta.hasPrevPage}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={!meta.hasNextPage}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
