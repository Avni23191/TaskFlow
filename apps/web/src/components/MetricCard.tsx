import React from 'react';

export interface MetricCardProps {
  title: string;
  count: number | string;
  unit: string;
  icon: string;
  tagText: string;
  tagVariant?: 'sky' | 'slate' | 'amber' | 'rose';
  footerIcon: string;
  footerText: string;
  footerVariant?: 'normal' | 'rose';
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  count,
  unit,
  icon,
  tagText,
  tagVariant = 'sky',
  footerIcon,
  footerText,
  footerVariant = 'normal',
}) => {
  const getTagClasses = () => {
    switch (tagVariant) {
      case 'rose':
        return 'bg-rose-500/10 dark:bg-rose-500/20 border-rose-500/25 dark:border-rose-500/30 text-rose-600 dark:text-rose-300';
      case 'amber':
        return 'bg-amber-500/10 dark:bg-amber-500/20 border-amber-500/25 dark:border-amber-500/30 text-amber-700 dark:text-amber-300';
      case 'slate':
        return 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';
      case 'sky':
      default:
        return 'bg-sky-500/10 dark:bg-sky-500/15 border-sky-400/25 text-sky-700 dark:text-sky-300';
    }
  };

  const getCardBorder = () => {
    if (tagVariant === 'rose') {
      return 'border-rose-200 dark:border-rose-500/20 hover:border-rose-400/40';
    }
    return 'border-slate-200 dark:border-sky-400/15 hover:border-sky-400/40';
  };

  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-white dark:bg-slate-900/40 backdrop-blur-xl border ${getCardBorder()} p-gutter-sm shadow-sm dark:shadow-[0_4px_20px_rgba(0,0,0,0.25)] transition-all hover:shadow-md flex flex-col justify-between`}
    >
      <div className="flex items-start justify-between">
        <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-500/30 dark:border-sky-400/30 flex items-center justify-center text-sky-600 dark:text-sky-300 shadow-sm dark:shadow-[0_0_10px_rgba(56,189,248,0.2)]">
          <span className="material-symbols-outlined text-[22px]">{icon}</span>
        </div>
        <span
          className={`inline-flex items-center px-space-sm py-space-xs rounded-full border text-[11px] font-semibold ${getTagClasses()}`}
        >
          {tagText}
        </span>
      </div>

      <div className="mt-space-lg">
        <div className="flex items-baseline gap-space-xs">
          <span className="text-3xl font-bold text-slate-900 dark:text-white">{count}</span>
          <span className="text-xs text-slate-500 dark:text-slate-400">{unit}</span>
        </div>
        <p className="text-sm font-semibold text-slate-900 dark:text-white mt-space-xs">{title}</p>
        <div
          className={`mt-space-md flex items-center gap-space-xs text-xs px-space-sm py-1 rounded border ${
            footerVariant === 'rose'
              ? 'bg-rose-50/70 dark:bg-slate-950/50 border-rose-200 dark:border-rose-500/15 text-slate-600 dark:text-slate-300'
              : 'bg-slate-100 dark:bg-slate-950/50 border-slate-200 dark:border-sky-400/10 text-slate-600 dark:text-slate-300'
          }`}
        >
          <span
            className={`material-symbols-outlined text-[16px] ${
              footerVariant === 'rose' ? 'text-rose-500' : 'text-sky-600 dark:text-sky-400'
            }`}
          >
            {footerIcon}
          </span>
          <span>{footerText}</span>
        </div>
      </div>
    </div>
  );
};

