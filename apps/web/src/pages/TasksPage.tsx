import React, { useCallback, useEffect, useState } from 'react';
import { AssignmentStatus, TaskPriority, TaskSummaryDto } from '@taskflow/contracts';
import { apiFetch } from '../lib/api';

interface TasksPageProps {
  mode: 'all' | 'assigned' | 'created';
  refreshTrigger: number;
  onOpenCreateTask: () => void;
  onOpenTaskDetail: (taskId: string) => void;
  onDataChanged: () => void;
}

export const TasksPage: React.FC<TasksPageProps> = ({
  mode,
  refreshTrigger,
  onOpenCreateTask,
  onOpenTaskDetail,
  onDataChanged,
}) => {
  const [tasks, setTasks] = useState<TaskSummaryDto[]>([]);
  const [deletedTasks, setDeletedTasks] = useState<TaskSummaryDto[]>([]);
  const [tab, setTab] = useState<'active' | 'deleted'>('active');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pageMeta = {
    all: {
      title: 'My Tasks',
      subtitle: 'All active tasks you created or are assigned to.',
    },
    assigned: {
      title: 'Assigned to Me',
      subtitle: 'Accept assignments within 3 days, track progress, and submit work for review.',
    },
    created: {
      title: 'Created by Me',
      subtitle: 'Manage tasks you own, assign contacts, review deliverables, or recover deleted tasks.',
    },
  }[mode];

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ scope: mode });
      if (search.trim()) params.set('q', search.trim());
      if (priorityFilter) params.set('priority', priorityFilter);

      const res = await apiFetch<TaskSummaryDto[]>(`/tasks?${params.toString()}`);
      setTasks(res.data);

      if (mode === 'all' || mode === 'created') {
        const delRes = await apiFetch<TaskSummaryDto[]>('/tasks?scope=deleted');
        setDeletedTasks(delRes.data);
      } else {
        setDeletedTasks([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tasks');
    } finally {
      setLoading(false);
    }
  }, [mode, search, priorityFilter]);

  useEffect(() => {
    setTab('active');
  }, [mode]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks, refreshTrigger]);

  const handleAccept = async (assignmentId: string) => {
    setBusyId(assignmentId);
    setError(null);
    try {
      await apiFetch(`/assignments/${assignmentId}/accept`, { method: 'POST' });
      await loadTasks();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept assignment');
    } finally {
      setBusyId(null);
    }
  };

  const handleStartProgress = async (assignmentId: string) => {
    setBusyId(assignmentId);
    setError(null);
    try {
      await apiFetch(`/assignments/${assignmentId}/progress`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'IN_PROGRESS' }),
      });
      await loadTasks();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setBusyId(null);
    }
  };

  const handleRestore = async (taskId: string) => {
    const notifyAssignees = window.confirm(
      'Notify previous assignees about this restoration? (Required overdue notices still apply if overdue.)'
    );
    setBusyId(taskId);
    setError(null);
    try {
      await apiFetch(`/tasks/${taskId}/restore`, {
        method: 'POST',
        body: JSON.stringify({ notifyAssignees, resumeNotificationSchedule: true }),
      });
      await loadTasks();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore task');
    } finally {
      setBusyId(null);
    }
  };

  const getPriorityClass = (p: TaskPriority) => {
    switch (p) {
      case TaskPriority.URGENT:
        return 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30';
      case TaskPriority.HIGH:
        return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
      case TaskPriority.MEDIUM:
        return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-400/30';
      default:
        return 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700';
    }
  };

  const displayedList = tab === 'deleted' ? deletedTasks : tasks;

  return (
    <div className="pt-5 pb-12 space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{pageMeta.title}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{pageMeta.subtitle}</p>
        </div>

        {(mode === 'all' || mode === 'created') && (
          <button
            onClick={onOpenCreateTask}
            className="h-9 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 self-start sm:self-auto shadow-[0_0_12px_rgba(56,189,248,0.25)]"
          >
            <span className="material-symbols-outlined text-[16px]">add</span>
            Create Task
          </button>
        )}
      </div>

      {/* Tabs + Search / Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {(mode === 'all' || mode === 'created') && (
          <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-sky-400/15 text-xs font-semibold self-start">
            <button
              onClick={() => setTab('active')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                tab === 'active'
                  ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Active ({tasks.length})
            </button>
            <button
              onClick={() => setTab('deleted')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                tab === 'deleted'
                  ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Recently Deleted ({deletedTasks.length})
            </button>
          </div>
        )}

        {tab === 'active' && (
          <div className="flex items-center gap-2 flex-1 md:max-w-md md:ml-auto">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="flex-1 h-9 px-3 rounded-lg bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-sky-400/20 text-xs"
            />
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-sky-400/20 text-xs"
            >
              <option value="">All Priorities</option>
              <option value={TaskPriority.URGENT}>Urgent</option>
              <option value={TaskPriority.HIGH}>High</option>
              <option value={TaskPriority.MEDIUM}>Medium</option>
              <option value={TaskPriority.LOW}>Low</option>
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs">
          {error}
        </div>
      )}

      {/* Task List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading tasks...</div>
      ) : displayedList.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-sky-400/15 p-10 text-center space-y-2">
          <span className="material-symbols-outlined text-4xl text-slate-400">inbox</span>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {tab === 'deleted'
              ? 'No recently deleted tasks (7-day recovery window).'
              : 'No tasks match this view yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayedList.map((task) => {
            const myAssign = task.myAssignment;
            return (
              <div
                key={task.id}
                className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-4 hover:border-sky-400/35 transition-all"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        {task.title}
                      </h3>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${getPriorityClass(
                          task.priority
                        )}`}
                      >
                        {task.priority}
                      </span>
                      {task.isCompleted && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                          Completed
                        </span>
                      )}
                      {task.isOverdue && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300">
                          Overdue
                        </span>
                      )}
                      {myAssign && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300">
                          My status: {myAssign.status.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>

                    {task.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {task.description}
                      </p>
                    )}

                    <div className="flex items-center gap-4 flex-wrap text-xs text-slate-500 dark:text-slate-400 pt-1">
                      <span>Creator: {task.creatorName}</span>
                      {task.dueDate && (
                        <span>Due: {new Date(task.dueDate).toLocaleString()}</span>
                      )}
                      {task.completionPercentage !== null && (
                        <span>
                          Progress: {task.approvedAssigneesCount}/{task.activeAssigneesCount}{' '}
                          approved ({task.completionPercentage}%)
                        </span>
                      )}
                      {tab === 'deleted' && task.recoveryExpiresAt && (
                        <span className="text-amber-600 dark:text-amber-400">
                          Recoverable until {new Date(task.recoveryExpiresAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {tab === 'active' && myAssign?.status === AssignmentStatus.PENDING_ACCEPTANCE && (
                      <button
                        disabled={busyId === myAssign.id}
                        onClick={() => void handleAccept(myAssign.id)}
                        className="h-8 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs"
                      >
                        Accept
                      </button>
                    )}

                    {tab === 'active' &&
                      (myAssign?.status === AssignmentStatus.ACCEPTED ||
                        myAssign?.status === AssignmentStatus.CHANGES_REQUESTED) && (
                        <button
                          disabled={busyId === myAssign.id}
                          onClick={() => void handleStartProgress(myAssign.id)}
                          className="h-8 px-3 rounded-lg border border-sky-400/40 text-sky-700 dark:text-sky-300 font-semibold text-xs"
                        >
                          Start Work
                        </button>
                      )}

                    {tab === 'deleted' ? (
                      <button
                        disabled={busyId === task.id}
                        onClick={() => void handleRestore(task.id)}
                        className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs"
                      >
                        Restore Task
                      </button>
                    ) : null}

                    <button
                      onClick={() => onOpenTaskDetail(task.id)}
                      className="h-8 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-sky-400/20 text-slate-700 dark:text-slate-200 hover:border-sky-400/50 text-xs font-medium"
                    >
                      Details
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
