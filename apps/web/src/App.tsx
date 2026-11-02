import React, { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { MetricCard, MetricCardProps } from './components/MetricCard';
import { ReviewCard, ReviewCardProps } from './components/ReviewCard';
import { DeadlinesTable, MilestoneItem } from './components/DeadlinesTable';
import { ApiStatusBanner } from './components/ApiStatusBanner';

export const App: React.FC = () => {
  const [activePath, setActivePath] = useState<string>('dashboard');
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);

  // Sample data conforming to Phase 0 rules and Stitch prototype
  const metricCards: MetricCardProps[] = [
    {
      title: 'Assigned to Me',
      count: 5,
      unit: 'assigned tasks',
      icon: 'assignment_ind',
      tagText: 'Active',
      tagVariant: 'sky',
      footerIcon: 'pending_actions',
      footerText: '1 awaiting initial acceptance',
    },
    {
      title: 'Created by Me',
      count: 8,
      unit: 'in flight',
      icon: 'draw',
      tagText: 'Creator Flow',
      tagVariant: 'slate',
      footerIcon: 'group',
      footerText: '3 multi-assignee tracks',
    },
    {
      title: 'Pending Reviews',
      count: 2,
      unit: 'pending',
      icon: 'rate_review',
      tagText: 'Action Required',
      tagVariant: 'sky',
      footerIcon: 'check_circle',
      footerText: 'Disposition awaiting approval',
    },
    {
      title: 'Overdue & Due Soon',
      count: 4,
      unit: 'critical tasks',
      icon: 'alarm',
      tagText: '1 Overdue',
      tagVariant: 'rose',
      footerIcon: 'notification_important',
      footerText: '3 expire within 48h',
      footerVariant: 'rose',
    },
  ];

  const reviewItems: ReviewCardProps[] = [
    {
      id: 'sub-1',
      taskTitle: 'Customer Onboarding Flow Redesign',
      versionBadge: 'v2.4 Final',
      submitterInitials: 'ER',
      submitterName: 'Elena Rostova',
      timeAgo: '42 minutes ago',
      targetMetric: 'Q4 Onboarding Metric',
      comment:
        'Revised all 6 modal transitions according to user research notes. Included zero-state illustrations and token definitions.',
      attachments: [
        { filename: 'onboarding_flow_v2.fig', size: '14.2 MB', icon: 'description' },
        { filename: 'user_dropoff_matrix.pdf', size: '1.8 MB', icon: 'analytics' },
      ],
    },
    {
      id: 'sub-2',
      taskTitle: 'GraphQL Federation Gateway Architecture',
      versionBadge: 'Tech RFC',
      submitterInitials: 'MC',
      submitterName: 'Marcus Chen',
      timeAgo: '3 hours ago',
      targetMetric: 'Core Infra Track',
      comment:
        'Benchmark testing complete with sub-12ms synthetic ping. Ready for schema routing sign-off before canary deploy.',
      attachments: [{ filename: 'rfc-federation-v1.md', size: '48 KB', icon: 'code_blocks' }],
    },
  ];

  const deadlineItems: MilestoneItem[] = [
    {
      id: 'task-1082',
      title: 'SOC2 Compliance Log Audit',
      code: 'TASK-1082',
      category: 'Security',
      priority: 'URGENT',
      dueIn: '4 hours (Today)',
      isOverdue: true,
      completionPercent: 66,
      approvedCount: 2,
      totalActiveAssignees: 3,
    },
    {
      id: 'task-1085',
      title: 'Mobile Browser Viewport Polish & Testing',
      code: 'TASK-1085',
      category: 'Frontend',
      priority: 'HIGH',
      dueIn: 'Tomorrow, 5:00 PM',
      completionPercent: 50,
      approvedCount: 1,
      totalActiveAssignees: 2,
    },
    {
      id: 'task-1090',
      title: 'Argon2id Session Token Expiry Migration',
      code: 'TASK-1090',
      category: 'Backend',
      priority: 'MEDIUM',
      dueIn: 'In 3 days',
      completionPercent: 100,
      approvedCount: 1,
      totalActiveAssignees: 1,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#080e1a] text-slate-800 dark:text-slate-100 flex transition-colors duration-200">
      {/* Sidebar Navigation */}
      <Sidebar activePath={activePath} onSelectPath={setActivePath} />

      {/* Main Canvas Area */}
      <div className="pl-64 flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <Header
          currentSection={activePath}
          onOpenCreateTask={() => setShowCreateModal(true)}
          unreadNotificationsCount={2}
        />

        {/* Content Body */}
        <main className="w-full pt-14 px-gutter min-h-screen text-slate-800 dark:text-slate-100">
          <div className="flex flex-col w-full pb-16">
            {/* Top Ambient Banner */}
            <section className="relative overflow-hidden rounded-xl bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200 dark:border-sky-400/15 shadow-sm dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)] p-margin my-space-lg transition-colors">
              <div className="absolute -right-16 -top-16 w-80 h-80 rounded-full bg-sky-400/10 dark:bg-sky-500/15 blur-3xl pointer-events-none" />
              <div className="absolute right-48 -bottom-10 w-64 h-64 rounded-full bg-cyan-400/10 blur-2xl pointer-events-none" />

              <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-gutter">
                <div className="space-y-space-xs max-w-xl">
                  <div className="flex items-center gap-space-sm flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-space-md py-space-xs rounded-full bg-sky-500/10 border border-sky-500/20 dark:border-sky-400/25 text-sky-700 dark:text-sky-300 text-xs font-semibold shadow-sm dark:shadow-[0_0_12px_rgba(56,189,248,0.15)]">
                      <span className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_6px_#38bdf8] animate-pulse" />
                      Cycle 02 (Sprint 4) • Day 8 of 14
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 text-xs font-medium">
                      Phase 1 Architecture Foundation
                    </span>
                  </div>

                  <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Welcome to TaskFlow <span className="inline-block transition-transform hover:rotate-12 duration-200">👋</span>
                  </h1>

                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    You have <span className="font-semibold text-sky-600 dark:text-sky-300">2 submissions</span> waiting for disposition and <span className="font-semibold text-rose-500 dark:text-rose-400">1 high-priority task</span> reaching its target deadline in 4 hours.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-space-sm shrink-0">
                  <ApiStatusBanner />
                </div>
              </div>
            </section>

            {/* Metric Summary Cards Grid */}
            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter mb-margin">
              {metricCards.map((card, idx) => (
                <MetricCard key={idx} {...card} />
              ))}
            </section>

            {/* Two-Column Workspace Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-start">
              {/* LEFT COLUMN: Pending Submissions Queue (8 Cols) */}
              <div className="lg:col-span-8 flex flex-col gap-margin">
                <section className="rounded-xl bg-white dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200 dark:border-sky-400/15 p-gutter-sm shadow-sm dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)] transition-colors">
                  <div className="flex items-center justify-between pb-space-md border-b border-slate-200 dark:border-sky-400/10">
                    <div className="flex items-center gap-space-sm">
                      <span className="w-1.5 h-6 rounded-full bg-sky-500 dark:bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
                      <div>
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                          Submissions Requiring Your Review
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Review deliverables and approve or request changes (Phase 0 Rules 7--9)
                        </p>
                      </div>
                    </div>
                    <button className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 flex items-center gap-1 transition-colors">
                      Full queue ({reviewItems.length})
                      <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                    </button>
                  </div>

                  <div className="space-y-space-md pt-space-md">
                    {reviewItems.map((item) => (
                      <ReviewCard
                        key={item.id}
                        {...item}
                        onReview={(id) => alert(`Review action initiated for submission: ${id}`)}
                        onRequestChanges={(id) => alert(`Request changes initiated for submission: ${id}`)}
                      />
                    ))}
                  </div>
                </section>

                {/* Deadlines & Urgent Pipeline */}
                <section className="rounded-xl bg-white dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200 dark:border-sky-400/15 p-gutter-sm shadow-sm dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)] transition-colors">
                  <div className="flex items-center justify-between pb-space-md border-b border-slate-200 dark:border-sky-400/10">
                    <div className="flex items-center gap-space-sm">
                      <span className="w-1.5 h-6 rounded-full bg-cyan-500 dark:bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
                      <div>
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                          Upcoming Deadlines & Urgent Pipeline
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Independent multi-assignee progress tracking (Phase 0 Rules 19--20, 43--44)
                        </p>
                      </div>
                    </div>
                  </div>

                  <DeadlinesTable
                    items={deadlineItems}
                    onViewTask={(id) => alert(`Viewing task: ${id}`)}
                  />
                </section>
              </div>

              {/* RIGHT COLUMN: Quick Actions & Specs Reference (4 Cols) */}
              <div className="lg:col-span-4 flex flex-col gap-margin">
                {/* Architecture & Rules Card */}
                <div className="rounded-xl bg-white dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200 dark:border-sky-400/15 p-gutter-sm shadow-sm dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)]">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-sky-400/10">
                    <span className="material-symbols-outlined text-sky-500">menu_book</span>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Active Specifications
                    </h3>
                  </div>
                  <div className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-sky-400/10">
                      <p className="font-semibold text-slate-900 dark:text-white">Phase 0 Rules (151 rules)</p>
                      <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                        Authoritative baseline for ownership, multi-assignees, review cycles, and notifications.
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-sky-400/10">
                      <p className="font-semibold text-slate-900 dark:text-white">Phase 1 Blueprint (v42)</p>
                      <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                        Modular monolith, PostgreSQL schema, Argon2id security, server-managed sessions.
                      </p>
                    </div>
                  </div>
                </div>

                {/* System Diagnostics Info */}
                <div className="rounded-xl bg-white dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200 dark:border-sky-400/15 p-gutter-sm shadow-sm dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)]">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-sky-400/10">
                    <span className="material-symbols-outlined text-emerald-500">tune</span>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Tech Stack Verification
                    </h3>
                  </div>
                  <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    <li className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Frontend:</span>
                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">React 18 + Vite + TS</span>
                    </li>
                    <li className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Backend API:</span>
                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">Node.js + Express + TS</span>
                    </li>
                    <li className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Database:</span>
                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">PostgreSQL (Prisma ORM)</span>
                    </li>
                    <li className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Design System:</span>
                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">Stitch (TaskFlow Calm Modern)</span>
                    </li>
                    <li className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Target:</span>
                      <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">Responsive Website</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Create Task Modal Placeholder */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-sky-400/20 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Create New Task</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-4">
              Task creation will connect to <code className="text-sky-500">POST /api/v1/tasks</code> in the next feature milestone.
            </p>
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-lg bg-sky-500 text-slate-950 font-semibold text-sm"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
