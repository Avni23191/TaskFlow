import React, { useCallback, useEffect, useState } from 'react';
import { PendingReviewQueueItemDto } from '@taskflow/contracts';
import { apiFetch } from '../lib/api';
import { ReviewModal } from '../components/ReviewModal';

interface ReviewsOverviewData {
  pendingForMyReview: PendingReviewQueueItemDto[];
  mySubmissions: Array<{
    submissionId: string;
    assignmentId: string;
    taskId: string;
    taskTitle: string;
    creatorName: string;
    cycleNumber: number;
    comment: string;
    state: 'PENDING_REVIEW' | 'WITHDRAWN' | 'REVIEWED';
    createdAt: string;
    withdrawnAt: string | null;
    latestReview: {
      id: string;
      decision: 'APPROVED' | 'RETURNED';
      feedbackComment: string;
      reviewerName: string;
      createdAt: string;
    } | null;
  }>;
  pastReviewedByMe: Array<{
    reviewId: string;
    submissionId: string;
    taskId: string;
    taskTitle: string;
    submitterName: string;
    decision: 'APPROVED' | 'RETURNED';
    feedbackComment: string;
    createdAt: string;
  }>;
}

interface ReviewsPageProps {
  refreshTrigger: number;
  onOpenTaskDetail: (taskId: string) => void;
  onDataChanged: () => void;
}

export const ReviewsPage: React.FC<ReviewsPageProps> = ({
  refreshTrigger,
  onOpenTaskDetail,
  onDataChanged,
}) => {
  const [data, setData] = useState<ReviewsOverviewData | null>(null);
  const [tab, setTab] = useState<'awaiting' | 'mine' | 'history'>('awaiting');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busySubId, setBusySubId] = useState<string | null>(null);

  const [reviewItem, setReviewItem] = useState<PendingReviewQueueItemDto | null>(null);
  const [initialDecision, setInitialDecision] = useState<'APPROVED' | 'RETURNED'>('APPROVED');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<ReviewsOverviewData>('/submissions/overview');
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reviews');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshTrigger]);

  const handleWithdraw = async (submissionId: string) => {
    setBusySubId(submissionId);
    setError(null);
    try {
      await apiFetch(`/submissions/${submissionId}/withdraw`, { method: 'POST' });
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to withdraw submission');
    } finally {
      setBusySubId(null);
    }
  };

  return (
    <div className="pt-5 pb-12 space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Submissions & Review
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Approve deliverables, request rework changes, or track and withdraw your own submissions.
        </p>
      </div>

      <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-sky-400/15 text-xs font-semibold">
        <button
          onClick={() => setTab('awaiting')}
          className={`px-3 py-1.5 rounded-md transition-all ${
            tab === 'awaiting'
              ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 shadow-xs'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          Awaiting My Review ({data?.pendingForMyReview.length || 0})
        </button>
        <button
          onClick={() => setTab('mine')}
          className={`px-3 py-1.5 rounded-md transition-all ${
            tab === 'mine'
              ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 shadow-xs'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          My Submissions ({data?.mySubmissions.length || 0})
        </button>
        <button
          onClick={() => setTab('history')}
          className={`px-3 py-1.5 rounded-md transition-all ${
            tab === 'history'
              ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 shadow-xs'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          Review History ({data?.pastReviewedByMe.length || 0})
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading submissions...</div>
      ) : tab === 'awaiting' ? (
        <div className="space-y-3">
          {data?.pendingForMyReview.length ? (
            data.pendingForMyReview.map((item) => (
              <div
                key={item.submissionId}
                className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {item.taskTitle}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-300 font-semibold">
                      Cycle {item.cycleNumber}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Submitted by <strong>{item.submitterName}</strong> •{' '}
                    {new Date(item.submittedAt).toLocaleString()}
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-200 italic">
                    “{item.comment}”
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    onClick={() => onOpenTaskDetail(item.taskId)}
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-sky-400/20 text-xs font-medium"
                  >
                    Details
                  </button>
                  <button
                    onClick={() => {
                      setInitialDecision('RETURNED');
                      setReviewItem(item);
                    }}
                    className="h-9 px-3 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-semibold"
                  >
                    Request Changes
                  </button>
                  <button
                    onClick={() => {
                      setInitialDecision('APPROVED');
                      setReviewItem(item);
                    }}
                    className="h-9 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold"
                  >
                    Approve
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-sky-400/15 p-10 text-center text-sm text-slate-500">
              No pending submissions awaiting your review.
            </div>
          )}
        </div>
      ) : tab === 'mine' ? (
        <div className="space-y-3">
          {data?.mySubmissions.length ? (
            data.mySubmissions.map((s) => (
              <div
                key={s.submissionId}
                className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {s.taskTitle}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                      {s.state.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Creator: {s.creatorName} • Submitted {new Date(s.createdAt).toLocaleString()}
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-200 italic">“{s.comment}”</p>
                  {s.latestReview && (
                    <p
                      className={`text-xs font-medium mt-1 ${
                        s.latestReview.decision === 'APPROVED'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {s.latestReview.decision} by {s.latestReview.reviewerName}
                      {s.latestReview.feedbackComment
                        ? `: “${s.latestReview.feedbackComment}”`
                        : ''}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {s.state === 'PENDING_REVIEW' && (
                    <button
                      disabled={busySubId === s.submissionId}
                      onClick={() => void handleWithdraw(s.submissionId)}
                      className="h-8 px-3 rounded-lg border border-amber-500/40 text-amber-600 dark:text-amber-300 text-xs font-semibold"
                    >
                      Withdraw
                    </button>
                  )}
                  <button
                    onClick={() => onOpenTaskDetail(s.taskId)}
                    className="h-8 px-3 rounded-lg border border-slate-200 dark:border-sky-400/20 text-xs font-medium"
                  >
                    Details
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-sky-400/15 p-10 text-center text-sm text-slate-500">
              You have not submitted any work yet.
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {data?.pastReviewedByMe.length ? (
            data.pastReviewedByMe.map((r) => (
              <div
                key={r.reviewId}
                className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-4 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {r.taskTitle}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        r.decision === 'APPROVED'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                      }`}
                    >
                      {r.decision}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Submitter: {r.submitterName} • Reviewed {new Date(r.createdAt).toLocaleString()}
                  </p>
                  {r.feedbackComment && (
                    <p className="text-xs text-slate-700 dark:text-slate-300 italic">
                      Feedback: “{r.feedbackComment}”
                    </p>
                  )}
                </div>
                <button
                  onClick={() => onOpenTaskDetail(r.taskId)}
                  className="h-8 px-3 rounded-lg border border-slate-200 dark:border-sky-400/20 text-xs font-medium shrink-0"
                >
                  Details
                </button>
              </div>
            ))
          ) : (
            <div className="rounded-xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-sky-400/15 p-10 text-center text-sm text-slate-500">
              No past reviews recorded yet.
            </div>
          )}
        </div>
      )}

      <ReviewModal
        submission={reviewItem}
        initialDecision={initialDecision}
        onClose={() => setReviewItem(null)}
        onReviewed={() => {
          void loadData();
          onDataChanged();
        }}
      />
    </div>
  );
};
