import React, { useCallback, useEffect, useState } from 'react';
import { NotificationCategory, NotificationDto, PaginationMeta } from '@taskflow/contracts';
import { apiFetch } from '../lib/api';

interface NotificationsPageProps {
  refreshTrigger: number;
  onOpenTaskDetail: (taskId: string) => void;
  onDataChanged: () => void;
}

type NotificationView = 'current' | 'pinned' | 'archived' | 'deleted';

export const NotificationsPage: React.FC<NotificationsPageProps> = ({
  refreshTrigger,
  onOpenTaskDetail,
  onDataChanged,
}) => {
  const [view, setView] = useState<NotificationView>('current');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [readStatus, setReadStatus] = useState('ALL');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<NotificationDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    // Rule 135 & 144: Selection resets on page / view change
    setSelectedIds([]);
    try {
      const params = new URLSearchParams({
        view,
        page: String(page),
        pageSize: '12',
        sort,
        readStatus,
      });
      if (q.trim()) params.set('q', q.trim());
      if (category) params.set('category', category);

      const res = await apiFetch<NotificationDto[]>(`/notifications?${params.toString()}`);
      setItems(res.data);
      setMeta(res.meta || null);

      // Rule 128: Opening current notification view automatically marks visible unread as read
      if (view === 'current' || view === 'pinned') {
        const visibleUnreadIds = res.data.filter((n) => !n.isRead).map((n) => n.id);
        if (visibleUnreadIds.length > 0) {
          await apiFetch('/notifications/mark-all-read', {
            method: 'POST',
            body: JSON.stringify({ ids: visibleUnreadIds }),
          });
          setItems((prev) =>
            prev.map((n) => (visibleUnreadIds.includes(n.id) ? { ...n, isRead: true } : n))
          );
          onDataChanged();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications');
    } finally {
      setLoading(false);
    }
  }, [view, page, sort, readStatus, q, category, onDataChanged]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications, refreshTrigger]);

  const toggleSelectAllPage = () => {
    if (selectedIds.length === items.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((n) => n.id));
    }
  };

  const toggleItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const runAction = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
      await loadNotifications();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed');
    }
  };

  const runBulk = async (
    action: 'ARCHIVE' | 'UNARCHIVE' | 'DELETE' | 'RESTORE' | 'PERMANENT_DELETE'
  ) => {
    if (selectedIds.length === 0) return;
    if (action === 'PERMANENT_DELETE') {
      if (!window.confirm('Permanently delete selected notifications? This cannot be undone.')) {
        return;
      }
    }
    await runAction(async () => {
      await apiFetch('/notifications/bulk-actions', {
        method: 'POST',
        body: JSON.stringify({ action, notificationIds: selectedIds }),
      });
    });
  };

  const allSelectedOnPage = items.length > 0 && selectedIds.length === items.length;

  return (
    <div className="pt-5 pb-12 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Notifications</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            In-app notification history • 30-day archive & 30-day Recently Deleted recovery
          </p>
        </div>

        {view === 'current' && items.length > 0 && (
          <button
            onClick={() =>
              void runAction(async () => {
                // Rules 124-125: Immediate Clear All current without confirmation
                await apiFetch('/notifications/clear-all', { method: 'POST' });
              })
            }
            className="h-8 px-3 rounded-lg border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 text-xs font-semibold self-start sm:self-auto"
          >
            Clear All Current
          </button>
        )}

        {view === 'deleted' && items.length > 0 && (
          <div className="flex gap-2">
            <button
              onClick={() =>
                void runAction(async () => {
                  await apiFetch('/notifications/restore-all-deleted', { method: 'POST' });
                })
              }
              className="h-8 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
            >
              Restore All
            </button>
            <button
              onClick={() => {
                if (
                  window.confirm(
                    'Permanently delete ALL notifications in Recently Deleted? This cannot be undone.'
                  )
                ) {
                  void runAction(async () => {
                    await apiFetch('/notifications/permanent-all-deleted', { method: 'DELETE' });
                  });
                }
              }}
              className="h-8 px-3 rounded-lg bg-rose-500 text-white text-xs font-semibold"
            >
              Delete All Permanently
            </button>
          </div>
        )}
      </div>

      {/* View Tabs */}
      <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-sky-400/15 text-xs font-semibold flex-wrap">
        {(
          [
            ['current', 'Current'],
            ['pinned', 'Pinned'],
            ['archived', 'Archived'],
            ['deleted', 'Recently Deleted'],
          ] as Array<[NotificationView, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => {
              setPage(1);
              setView(id);
            }}
            className={`px-3 py-1.5 rounded-md transition-all ${
              view === id
                ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <input
          type="text"
          value={q}
          onChange={(e) => {
            setPage(1);
            setQ(e.target.value);
          }}
          placeholder="Search notifications..."
          className="h-9 px-3 rounded-lg bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-sky-400/20 text-xs"
        />

        <select
          value={category}
          onChange={(e) => {
            setPage(1);
            setCategory(e.target.value);
          }}
          className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-sky-400/20 text-xs"
        >
          <option value="">All Categories</option>
          {Object.values(NotificationCategory).map((c) => (
            <option key={c} value={c}>
              {c.replace('_', ' ')}
            </option>
          ))}
        </select>

        {view !== 'deleted' && (
          <select
            value={readStatus}
            onChange={(e) => {
              setPage(1);
              setReadStatus(e.target.value);
            }}
            className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-sky-400/20 text-xs"
          >
            <option value="ALL">All (Read & Unread)</option>
            <option value="UNREAD">Unread only</option>
            <option value="READ">Read only</option>
          </select>
        )}

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-sky-400/20 text-xs"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="category">By Category</option>
        </select>
      </div>

      {/* Bulk Toolbar */}
      {items.length > 0 && (
        <div className="flex items-center justify-between flex-wrap gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 text-xs">
          <label className="flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={allSelectedOnPage}
              onChange={toggleSelectAllPage}
              className="rounded border-slate-300 text-sky-500"
            />
            <span>
              Select all on page ({selectedIds.length} selected)
            </span>
          </label>

          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              {(view === 'current' || view === 'pinned') && (
                <button
                  onClick={() => void runBulk('ARCHIVE')}
                  className="px-2.5 py-1 rounded bg-slate-200 dark:bg-slate-800 font-semibold"
                >
                  Archive Selected
                </button>
              )}
              {(view === 'archived' || view === 'pinned') && (
                <button
                  onClick={() => void runBulk('UNARCHIVE')}
                  className="px-2.5 py-1 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold"
                >
                  Restore to Current
                </button>
              )}
              {view !== 'deleted' ? (
                <button
                  onClick={() => void runBulk('DELETE')}
                  className="px-2.5 py-1 rounded bg-rose-500/15 text-rose-600 dark:text-rose-300 font-semibold"
                >
                  Delete Selected
                </button>
              ) : (
                <>
                  <button
                    onClick={() => void runBulk('RESTORE')}
                    className="px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold"
                  >
                    Restore Selected
                  </button>
                  <button
                    onClick={() => void runBulk('PERMANENT_DELETE')}
                    className="px-2.5 py-1 rounded bg-rose-500 text-white font-semibold"
                  >
                    Permanent Delete
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs">
          {error}
        </div>
      )}

      {/* List */}
      {loading && items.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading notifications...</div>
      ) : items.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-sky-400/15 p-10 text-center space-y-2">
          <span className="material-symbols-outlined text-4xl text-slate-400">
            notifications_none
          </span>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {q.trim()
              ? 'No notifications match your search.'
              : `No ${view === 'current' ? '' : view + ' '}notifications yet.`}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <div
              key={n.id}
              className={`rounded-xl border p-4 transition-all ${
                n.isRead
                  ? 'bg-white dark:bg-slate-900/40 border-slate-200 dark:border-sky-400/10'
                  : 'bg-sky-50/70 dark:bg-sky-950/20 border-sky-300 dark:border-sky-400/30'
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(n.id)}
                  onChange={() => toggleItem(n.id)}
                  className="mt-1 rounded border-slate-300 text-sky-500"
                />

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {n.title}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                      {n.category}
                    </span>
                    {n.isPinned && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 font-semibold">
                        Pinned
                      </span>
                    )}
                    {n.isArchived && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-500 font-semibold">
                        Archived
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                  <p className="text-[11px] text-slate-400">
                    {new Date(n.createdAt).toLocaleString()}
                    {n.recoveryExpiresAt
                      ? ` • Recoverable until ${new Date(n.recoveryExpiresAt).toLocaleDateString()}`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  {n.targetType === 'TASK' && n.targetId && !n.deletedAt && (
                    <button
                      onClick={() => {
                        if (!n.isRead) {
                          void runAction(async () => {
                            await apiFetch(`/notifications/${n.id}/read`, { method: 'POST' });
                          });
                        }
                        onOpenTaskDetail(n.targetId!);
                      }}
                      className="px-2.5 py-1 rounded-md border border-sky-400/30 text-sky-600 dark:text-sky-300 text-xs font-medium"
                    >
                      Open Task
                    </button>
                  )}

                  {!n.deletedAt ? (
                    <>
                      {!n.isArchived && (
                        <button
                          onClick={() =>
                            void runAction(async () => {
                              await apiFetch(
                                `/notifications/${n.id}/${n.isRead ? 'unread' : 'read'}`,
                                { method: 'POST' }
                              );
                            })
                          }
                          className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs"
                        >
                          {n.isRead ? 'Mark Unread' : 'Mark Read'}
                        </button>
                      )}

                      <button
                        onClick={() =>
                          void runAction(async () => {
                            await apiFetch(`/notifications/${n.id}/pin`, { method: 'POST' });
                          })
                        }
                        className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs"
                      >
                        {n.isPinned ? 'Unpin' : 'Pin'}
                      </button>

                      <button
                        onClick={() =>
                          void runAction(async () => {
                            await apiFetch(
                              `/notifications/${n.id}/${n.isArchived ? 'restore' : 'archive'}`,
                              { method: 'POST' }
                            );
                          })
                        }
                        className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs"
                      >
                        {n.isArchived ? 'Unarchive' : 'Archive'}
                      </button>

                      <button
                        onClick={() =>
                          void runAction(async () => {
                            await apiFetch(`/notifications/${n.id}`, { method: 'DELETE' });
                          })
                        }
                        className="px-2 py-1 rounded-md text-rose-500 hover:bg-rose-500/10 text-xs"
                      >
                        Delete
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() =>
                          void runAction(async () => {
                            await apiFetch(`/notifications/${n.id}/restore`, { method: 'POST' });
                          })
                        }
                        className="px-2.5 py-1 rounded-md bg-emerald-500 text-slate-950 font-semibold text-xs"
                      >
                        Restore
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm('Permanently delete this notification?')) {
                            void runAction(async () => {
                              await apiFetch(`/notifications/${n.id}/permanent`, {
                                method: 'DELETE',
                              });
                            });
                          }
                        }}
                        className="px-2.5 py-1 rounded-md bg-rose-500 text-white font-semibold text-xs"
                      >
                        Delete Forever
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
          <span>
            Page {meta.page} of {meta.totalPages} ({meta.totalItems} items)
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
