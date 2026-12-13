import React from 'react';

export interface SubmissionAttachment {
  filename: string;
  size: string;
  icon: string;
}

export interface ReviewCardProps {
  id: string;
  taskTitle: string;
  versionBadge: string;
  submitterInitials: string;
  submitterName: string;
  timeAgo: string;
  targetMetric: string;
  comment: string;
  attachments: SubmissionAttachment[];
  onReview?: (id: string) => void;
  onRequestChanges?: (id: string) => void;
}

export const ReviewCard: React.FC<ReviewCardProps> = ({
  id,
  taskTitle,
  versionBadge,
  submitterInitials,
  submitterName,
  timeAgo,
  targetMetric,
  comment,
  attachments,
  onReview,
  onRequestChanges,
}) => {
  return (
    <div className="p-space-lg rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-sky-400/15 hover:border-sky-400/35 hover:bg-slate-100/80 dark:hover:bg-slate-900/50 transition-all">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-space-md">
        <div className="flex items-start gap-space-md min-w-0">
          <div className="w-10 h-10 rounded-full bg-sky-500/15 dark:bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-700 dark:text-sky-200 font-semibold shrink-0 shadow-[0_0_10px_rgba(56,189,248,0.2)] text-sm">
            {submitterInitials}
          </div>
          <div className="space-y-space-xs min-w-0">
            <div className="flex items-center gap-space-sm flex-wrap">
              <span className="font-semibold text-slate-900 dark:text-white text-base">
                {taskTitle}
              </span>
              <span className="px-space-sm py-0.5 rounded-full bg-sky-500/10 border border-sky-400/20 text-sky-700 dark:text-sky-300 text-[11px] font-semibold">
                {versionBadge}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Submitted by <strong className="text-slate-800 dark:text-slate-200 font-semibold">{submitterName}</strong> • {timeAgo} • Target: {targetMetric}
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-sky-400/10 p-space-sm rounded-lg mt-space-sm italic">
              “{comment}”
            </p>

            {/* Attachments */}
            {attachments.length > 0 && (
              <div className="flex items-center gap-space-sm pt-space-xs flex-wrap">
                {attachments.map((att, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-space-sm py-1 rounded-md bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-sky-400/15 text-slate-700 dark:text-slate-200 text-xs shadow-xs"
                  >
                    <span className="material-symbols-outlined text-[16px] text-sky-600 dark:text-sky-400">
                      {att.icon}
                    </span>
                    {att.filename} ({att.size})
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Decision CTAs */}
        <div className="flex md:flex-col items-center gap-space-xs shrink-0 self-end md:self-start">
          <button
            onClick={() => onReview?.(id)}
            className="w-full md:w-32 h-9 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-1.5 shadow-[0_0_15px_rgba(56,189,248,0.3)] transition-all active:scale-95"
          >
            <span className="material-symbols-outlined text-[18px]">verified</span>
            Review
          </button>
          <button
            onClick={() => onRequestChanges?.(id)}
            className="w-full md:w-32 h-9 rounded-lg bg-slate-200 dark:bg-slate-800/80 border border-slate-300 dark:border-sky-400/20 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-300/80 dark:hover:bg-slate-700/80 text-sm font-medium flex items-center justify-center gap-1.5 transition-all"
          >
            <span className="material-symbols-outlined text-[18px]">reply</span>
            Changes
          </button>
        </div>
      </div>
    </div>
  );
};

