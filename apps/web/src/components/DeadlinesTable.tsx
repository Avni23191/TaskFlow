import React from 'react';

export interface MilestoneItem {
  id: string;
  title: string;
  code: string;
  category: string;
  priority: 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW';
  dueIn: string;
  isOverdue?: boolean;
  completionPercent: number;
  approvedCount: number;
  totalActiveAssignees: number;
}

interface DeadlinesTableProps {
  items: MilestoneItem[];
  onViewTask?: (id: string) => void;
}

export const DeadlinesTable: React.FC<DeadlinesTableProps> = ({ items, onViewTask }) => {
  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'URGENT':
        return 'bg-rose-500/10 dark:bg-rose-500/20 border-rose-500/25 text-rose-600 dark:text-rose-300';
      case 'HIGH':
        return 'bg-amber-500/10 dark:bg-amber-500/20 border-amber-500/25 text-amber-700 dark:text-amber-300';
      case 'MEDIUM':
        return 'bg-sky-500/10 dark:bg-sky-500/15 border-sky-400/25 text-sky-700 dark:text-sky-300';
      default:
        return 'bg-slate-100 dark:bg-slate-800 border-slate-200 text-slate-600 dark:text-slate-400';
    }
  };

  return (
    <div className="overflow-x-auto mt-space-md">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider bg-slate-100 dark:bg-slate-950/60 rounded-lg border border-slate-200 dark:border-sky-400/10">
            <th className="py-2.5 px-4 rounded-l-lg">Task Title</th>
            <th className="py-2.5 px-4">Priority</th>
            <th className="py-2.5 px-4">Due In</th>
            <th className="py-2.5 px-4">Assignee Progress</th>
            <th className="py-2.5 px-4 text-right rounded-r-lg">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-sky-400/10 text-sm">
          {items.map((item) => (
            <tr
              key={item.id}
              className="hover:bg-slate-100/60 dark:hover:bg-slate-800/30 transition-colors"
            >
              <td className="py-space-md px-4">
                <div className="flex flex-col">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {item.category} • {item.code}
                  </span>
                </div>
              </td>
              <td className="py-space-md px-4">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${getPriorityBadge(
                    item.priority
                  )}`}
                >
                  {item.priority}
                </span>
              </td>
              <td className="py-space-md px-4">
                <span
                  className={`font-medium ${
                    item.isOverdue
                      ? 'text-rose-600 dark:text-rose-400 font-semibold'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {item.dueIn}
                </span>
              </td>
              <td className="py-space-md px-4">
                <div className="flex flex-col gap-1 w-44">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {item.approvedCount}/{item.totalActiveAssignees} approved
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {item.completionPercent}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-500 transition-all duration-300"
                      style={{ width: `${item.completionPercent}%` }}
                    />
                  </div>
                </div>
              </td>
              <td className="py-space-md px-4 text-right">
                <button
                  onClick={() => onViewTask?.(item.id)}
                  className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors"
                >
                  Details
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

