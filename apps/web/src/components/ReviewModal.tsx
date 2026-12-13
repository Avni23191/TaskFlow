import React, { useState } from 'react';
import { PendingReviewQueueItemDto } from '@taskflow/contracts';
import { apiFetch } from '../lib/api';

interface ReviewModalProps {
  submission: PendingReviewQueueItemDto | null;
  initialDecision?: 'APPROVED' | 'RETURNED';
  onClose: () => void;
  onReviewed: () => void;
}

export const ReviewModal: React.FC<ReviewModalProps> = ({
  submission,
  initialDecision = 'APPROVED',
  onClose,
  onReviewed,
}) => {
  const [decision, setDecision] = useState<'APPROVED' | 'RETURNED'>(initialDecision);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    setDecision(initialDecision);
    setFeedbackComment('');
    setError(null);
  }, [submission?.submissionId, initialDecision]);

  if (!submission) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (decision === 'RETURNED' && !feedbackComment.trim()) {
      setError('Please enter rework feedback explaining what needs to change.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/submissions/${submission.submissionId}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ decision, feedbackComment }),
      });
      onReviewed();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-sky-400/20 p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Review Deliverable
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {submission.taskTitle} • Cycle {submission.cycleNumber}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="mt-4 p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/15 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Submitted by <strong className="text-slate-900 dark:text-white">{submission.submitterName}</strong>
          </p>
          <p className="text-sm text-slate-700 dark:text-slate-200 italic">
            “{submission.comment}”
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setDecision('APPROVED')}
              className={`p-3 rounded-xl border text-left transition-all ${
                decision === 'APPROVED'
                  ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold text-sm">
                <span className="material-symbols-outlined text-[18px]">verified</span>
                Approve Work
              </div>
              <p className="text-[11px] opacity-80 mt-0.5">
                Marks assignee approved toward task completion.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setDecision('RETURNED')}
              className={`p-3 rounded-xl border text-left transition-all ${
                decision === 'RETURNED'
                  ? 'bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold text-sm">
                <span className="material-symbols-outlined text-[18px]">reply</span>
                Request Changes
              </div>
              <p className="text-[11px] opacity-80 mt-0.5">
                Returns assignment with rework comments.
              </p>
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {decision === 'RETURNED' ? 'Rework Feedback *' : 'Review Notes (Optional)'}
            </label>
            <textarea
              rows={3}
              required={decision === 'RETURNED'}
              value={feedbackComment}
              onChange={(e) => setFeedbackComment(e.target.value)}
              placeholder={
                decision === 'RETURNED'
                  ? 'Explain clearly what needs to be revised...'
                  : 'Optional approval note...'
              }
              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`px-5 py-2 rounded-lg font-semibold text-sm ${
                decision === 'APPROVED'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {busy
                ? 'Saving...'
                : decision === 'APPROVED'
                ? 'Confirm Approval'
                : 'Return for Rework'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
