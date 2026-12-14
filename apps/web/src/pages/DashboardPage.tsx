import React, { useCallback, useEffect, useState } from 'react';
import { DashboardSummaryDto, PendingReviewQueueItemDto } from '@taskflow/contracts';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MetricCard } from '../components/MetricCard';
import { ReviewModal } from '../components/ReviewModal';

interface DashboardPageProps {
  refreshTrigger: number;
  onNavigate: (path: string) => void;
  onOpenTaskDetail: (taskId: string) => void;
  onDataChanged: () => void;
  onSummaryLoaded?: (summary: DashboardSummaryDto) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  refreshTrigger,
  onNavigate,
  onOpenTaskDetail,
  onDataChanged,
  onSummaryLoaded,
}) => {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reviewModalItem, setReviewModalItem] = useState<PendingReviewQueueItemDto | null>(null);
  const [reviewModalDecision, setReviewModalDecision] = useState<'APPROVED' | 'RETURNED'>(
    'APPROVED'
  );

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<DashboardSummaryDto>('/dashboard/summary');
      setSummary(res.data);
      onSummaryLoaded?.(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [onSummaryLoaded]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary, refreshTrigger]);

  if (loading && !summary) {
    return (
      <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading your workspace summary...
      </div>
    );
  }

  if (error && !summary) {
    return (
      <div className="my-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-sm flex items-center justify-between">
        <span>{error}</span>
        <button onClick={() => void loadSummary()} className="underline font-semibold">
          Retry
        </button>
      </div>
    );
  }

  const totalDueOrOverdue = (summary?.overdueCount || 0) + (summary?.dueSoonCount || 0);

  return (
    <div className="flex flex-col w-full pb-12 space-y-6 pt-5">
      {/* Simplified Welcome Header */}
      <section className="relative overflow-hidden rounded-xl bg-white/80 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200 dark:border-sky-400/15 shadow-sm dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)] p-6 transition-colors">
        <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-sky-400/10 dark:bg-sky-500/15 blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-1.5 max-w-2xl">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Welcome to TaskFlow, {user?.profile.displayName?.split(' ')[0] || 'there'} 👋
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            You have{' '}
            <span className="font-semibold text-sky-600 dark:text-sky-300">
              {summary?.assignedToMeCount || 0} assigned task
              {summary?.assignedToMeCount === 1 ? '' : 's'}
            </span>
            ,{' '}
            <span className="font-semibold text-sky-600 dark:text-sky-300">
              {summary?.pendingReviewsCount || 0} submission
              {summary?.pendingReviewsCount === 1 ? '' : 's'}
            </span>{' '}
            awaiting your review, and{' '}
            <span
              className={`font-semibold ${
                (summary?.overdueCount || 0) > 0
                  ? 'text-rose-500 dark:text-rose-400'
                  : 'text-slate-800 dark:text-slate-200'
              }`}
            >
              {totalDueOrOverdue} task{totalDueOrOverdue === 1 ? '' : 's'} due or overdue
            </span>
            .
          </p>
        </div>
      </section>

      {/* Only Essential 3 Summary Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
        <div onClick={() => onNavigate('assigned-to-me')} className="cursor-pointer">
          <MetricCard
            title="Assigned to Me"
            count={summary?.assignedToMeCount || 0}
            unit="active tasks"
            icon="assignment_ind"
            tagText={
              summary && summary.pendingAcceptanceCount > 0
                ? `${summary.pendingAcceptanceCount} New`
                : 'Up to date'
            }
            tagVariant="sky"
            footerIcon="pending_actions"
            footerText={`${summary?.pendingAcceptanceCount || 0} awaiting acceptance • ${
              summary?.ongoingAssignedCount || 0
            } ongoing`}
          />
        </div>

        <div onClick={() => onNavigate('submissions-and-reviews')} className="cursor-pointer">
          <MetricCard
            title="Pending Reviews"
            count={summary?.pendingReviewsCount || 0}
            unit="submissions"
            icon="rate_review"
            tagText={
              summary && summary.pendingReviewsCount > 0 ? 'Action Required' : 'Clear'
            }
            tagVariant="sky"
            footerIcon="check_circle"
            footerText="Deliverables awaiting your decision"
          />
        </div>

        <div onClick={() => onNavigate('my-tasks')} className="cursor-pointer">
          <MetricCard
            title="Due / Overdue"
            count={totalDueOrOverdue}
            unit="tasks"
            icon="alarm"
            tagText={
              summary && summary.overdueCount > 0
                ? `${summary.overdueCount} Overdue`
                : 'On Track'
            }
            tagVariant={summary && summary.overdueCount > 0 ? 'rose' : 'slate'}
            footerIcon="notification_important"
            footerText={`${summary?.overdueCount || 0} overdue • ${
              summary?.dueSoonCount || 0
            } due within 48h`}
            footerVariant={summary && summary.overdueCount > 0 ? 'rose' : 'normal'}
          />
        </div>
      </section>

      {/* Bottom Review Section: Submissions Requiring Your Review */}
      <section className="rounded-xl bg-white dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200 dark:border-sky-400/15 p-5 shadow-sm dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)] transition-colors">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-sky-400/10 gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <span className="w-1.5 h-6 rounded-full bg-sky-500 dark:bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Submissions Requiring Your Review
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspect deliverables and approve or request changes
              </p>
            </div>
          </div>

          <button
            onClick={() => onNavigate('submissions-and-reviews')}
            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 flex items-center gap-1 transition-colors"
          >
            Full review queue ({summary?.pendingReviews.length || 0})
            <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
          </button>
        </div>

        <div className="space-y-3 pt-4">
          {summary && summary.pendingReviews.length > 0 ? (
            summary.pendingReviews.map((item) => (
              <div
                key={item.submissionId}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-sky-400/15 hover:border-sky-400/35 transition-all"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-sky-500/15 dark:bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-700 dark:text-sky-200 font-semibold shrink-0 text-sm">
                      {item.submitterInitials}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-900 dark:text-white text-base">
                          {item.taskTitle}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/10 border border-sky-400/20 text-sky-700 dark:text-sky-300 text-[11px] font-semibold">
                          Cycle {item.cycleNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-medium">
                          {item.taskPriority}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Submitted by{' '}
                        <strong className="text-slate-800 dark:text-slate-200 font-semibold">
                          {item.submitterName}
                        </strong>{' '}
                        • {new Date(item.submittedAt).toLocaleString()}
                      </p>
                      <p className="text-sm text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-sky-400/10 p-2.5 rounded-lg mt-1.5 italic">
                        “{item.comment}”
                      </p>
                    </div>
                  </div>

                  {/* Working Details & Review Changes buttons */}
                  <div className="flex md:flex-col items-center gap-2 shrink-0 self-end md:self-start">
                    <button
                      onClick={() => onOpenTaskDetail(item.taskId)}
                      className="w-full md:w-36 h-9 rounded-lg bg-slate-200/80 dark:bg-slate-800 border border-slate-300 dark:border-sky-400/20 text-slate-800 dark:text-slate-200 hover:bg-slate-300/80 dark:hover:bg-slate-700 font-medium text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <span className="material-symbols-outlined text-[16px]">visibility</span>
                      Details
                    </button>
                    <button
                      onClick={() => {
                        setReviewModalDecision('APPROVED');
                        setReviewModalItem(item);
                      }}
                      className="w-full md:w-36 h-9 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 shadow-[0_0_12px_rgba(56,189,248,0.25)] transition-all"
                    >
                      <span className="material-symbols-outlined text-[16px]">rate_review</span>
                      Review Changes
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-10 text-center space-y-2">
              <span className="material-symbols-outlined text-4xl text-emerald-500/70">
                task_alt
              </span>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                All caught up! No submissions are waiting for your review.
              </p>
            </div>
          )}
        </div>
      </section>

      <ReviewModal
        submission={reviewModalItem}
        initialDecision={reviewModalDecision}
        onClose={() => setReviewModalItem(null)}
        onReviewed={() => {
          void loadSummary();
          onDataChanged();
        }}
      />
    </div>
  );
};
