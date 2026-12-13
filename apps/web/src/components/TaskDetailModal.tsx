import React, { useCallback, useEffect, useState } from 'react';
import {
  AssignmentStatus,
  ContactDto,
  TaskDetailDto,
  TaskPriority,
  TaskVisibility,
} from '@taskflow/contracts';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface TaskDetailModalProps {
  taskId: string | null;
  onClose: () => void;
  onChanged: () => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  taskId,
  onClose,
  onChanged,
}) => {
  const { user } = useAuth();
  const [task, setTask] = useState<TaskDetailDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Edit state (Creator only)
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPriority, setEditPriority] = useState<TaskPriority>(TaskPriority.MEDIUM);
  const [editDueDate, setEditDueDate] = useState('');
  const [editVisibility, setEditVisibility] = useState<TaskVisibility>(TaskVisibility.FULL_PROGRESS);

  // Submit work form (Assignee)
  const [submitComment, setSubmitComment] = useState('');
  const [showSubmitForm, setShowSubmitForm] = useState(false);

  // Add comment
  const [commentText, setCommentText] = useState('');

  // Contacts for adding assignees
  const [contacts, setContacts] = useState<ContactDto[]>([]);
  const [addAssigneeId, setAddAssigneeId] = useState('');

  // Inline review state inside detail view
  const [reviewingSubId, setReviewingSubId] = useState<string | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'APPROVED' | 'RETURNED'>('APPROVED');
  const [reviewFeedback, setReviewFeedback] = useState('');

  const loadTask = useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<TaskDetailDto>(`/tasks/${taskId}`);
      setTask(res.data);
      setEditTitle(res.data.title);
      setEditDesc(res.data.description);
      setEditPriority(res.data.priority);
      setEditVisibility(res.data.visibility);
      setEditDueDate(
        res.data.dueDate ? new Date(res.data.dueDate).toISOString().slice(0, 16) : ''
      );
      if (res.data.isCreator) {
        const contactsRes = await apiFetch<ContactDto[]>('/contacts').catch(() => ({ data: [] }));
        setContacts(contactsRes.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load task details');
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    setIsEditing(false);
    setShowSubmitForm(false);
    setReviewingSubId(null);
    void loadTask();
  }, [loadTask]);

  if (!taskId) return null;

  const runAction = async (fn: () => Promise<void>) => {
    setBusyAction(true);
    setError(null);
    try {
      await fn();
      await loadTask();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    await runAction(async () => {
      await apiFetch(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle,
          description: editDesc,
          priority: editPriority,
          visibility: editVisibility,
          dueDate: editDueDate ? new Date(editDueDate).toISOString() : null,
        }),
      });
      setIsEditing(false);
    });
  };

  const handleDeleteTask = async () => {
    if (!task) return;
    if (task.pendingReviewCount > 0 || task.hasActiveWork) {
      const ok = window.confirm(
        'Warning: Assignees have active work or pending submissions on this task. Delete anyway? (Recoverable for 7 days)'
      );
      if (!ok) return;
    }
    await runAction(async () => {
      await apiFetch(`/tasks/${task.id}`, { method: 'DELETE' });
      onChanged();
      onClose();
    });
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !commentText.trim()) return;
    await runAction(async () => {
      await apiFetch(`/tasks/${task.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: commentText }),
      });
      setCommentText('');
    });
  };

  const handleSubmitWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task?.myAssignment) return;
    await runAction(async () => {
      await apiFetch(`/assignments/${task.myAssignment!.id}/submissions`, {
        method: 'POST',
        body: JSON.stringify({ comment: submitComment }),
      });
      setSubmitComment('');
      setShowSubmitForm(false);
    });
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingSubId) return;
    await runAction(async () => {
      await apiFetch(`/submissions/${reviewingSubId}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          decision: reviewDecision,
          feedbackComment: reviewFeedback,
        }),
      });
      setReviewingSubId(null);
      setReviewFeedback('');
    });
  };

  const myAssignment = task?.myAssignment;
  const activePendingSubmission = myAssignment?.submissions.find(
    (s) => s.state === 'PENDING_REVIEW'
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-sky-400/20 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300">
                Cycle {task?.cycleNumber || 1}
              </span>
              {task && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {task.priority}
                </span>
              )}
              {task?.isCompleted && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  Completed
                </span>
              )}
              {task?.isOverdue && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300">
                  Overdue
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1.5">
              {task?.title || 'Loading task...'}
            </h2>
            {task && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Created by {task.creatorName} • Visibility: {task.visibility.replace('_', ' ')}
                {task.dueDate ? ` • Due ${new Date(task.dueDate).toLocaleString()}` : ''}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {task && (
              <button
                onClick={() =>
                  void runAction(async () => {
                    await apiFetch(`/tasks/${task.id}/notification-mute`, {
                      method: 'PUT',
                      body: JSON.stringify({ muted: !task.isMuted }),
                    });
                  })
                }
                title={task.isMuted ? 'Unmute notifications for this task' : 'Mute task notifications'}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1 ${
                  task.isMuted
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">
                  {task.isMuted ? 'notifications_off' : 'notifications_active'}
                </span>
                {task.isMuted ? 'Muted' : 'Mute'}
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        </div>

        {loading && !task ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading task details...</div>
        ) : error && !task ? (
          <div className="py-8 text-center text-sm text-rose-500">{error}</div>
        ) : task ? (
          <div className="mt-5 space-y-6">
            {error && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs">
                {error}
              </div>
            )}

            {/* Description or Creator Edit Form */}
            {!isEditing ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {task.description || 'No description provided.'}
                </p>

                {task.isCreator && !task.deletedAt && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      onClick={() => setIsEditing(true)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-sky-400/20 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[15px]">edit</span>
                      Edit Details
                    </button>

                    {task.isCompleted && (
                      <button
                        disabled={busyAction}
                        onClick={() =>
                          void runAction(async () => {
                            await apiFetch(`/tasks/${task.id}/reopen`, { method: 'POST' });
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[15px]">refresh</span>
                        Reopen Task (New Cycle)
                      </button>
                    )}

                    <button
                      disabled={busyAction}
                      onClick={() => void handleDeleteTask()}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-medium flex items-center gap-1 ml-auto"
                    >
                      <span className="material-symbols-outlined text-[15px]">delete</span>
                      Delete Task
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSaveEdit} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 space-y-3">
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                    className="h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value={TaskPriority.LOW}>Low</option>
                    <option value={TaskPriority.MEDIUM}>Medium</option>
                    <option value={TaskPriority.HIGH}>High</option>
                    <option value={TaskPriority.URGENT}>Urgent</option>
                  </select>
                  <input
                    type="datetime-local"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                    className="h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <select
                    value={editVisibility}
                    onChange={(e) => setEditVisibility(e.target.value as TaskVisibility)}
                    className="h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value={TaskVisibility.FULL_PROGRESS}>Full Progress</option>
                    <option value={TaskVisibility.SUMMARY_ONLY}>Summary Only</option>
                    <option value={TaskVisibility.PRIVATE}>Private Progress</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyAction}
                    className="px-4 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-semibold text-xs"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            )}

            {/* My Assignment Actions (if current user is assigned) */}
            {myAssignment && !task.deletedAt && (
              <div className="p-4 rounded-xl bg-sky-500/5 border border-sky-400/25 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-xs font-semibold text-sky-700 dark:text-sky-300 uppercase tracking-wider">
                      Your Assignment Status: {myAssignment.status.replace(/_/g, ' ')}
                    </p>
                    {myAssignment.status === AssignmentStatus.PENDING_ACCEPTANCE && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Accept before {new Date(myAssignment.expiresAt).toLocaleString()} (3-day window)
                      </p>
                    )}
                  </div>

                  {myAssignment.isCollaborationPaused ? (
                    <span className="text-xs text-amber-600 dark:text-amber-300 font-medium">
                      Collaboration paused while contact request is pending
                    </span>
                  ) : (
                    <div className="flex items-center gap-2 flex-wrap">
                      {myAssignment.status === AssignmentStatus.PENDING_ACCEPTANCE && (
                        <button
                          disabled={busyAction}
                          onClick={() =>
                            void runAction(async () => {
                              await apiFetch(`/assignments/${myAssignment.id}/accept`, {
                                method: 'POST',
                              });
                            })
                          }
                          className="px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs"
                        >
                          Accept Assignment
                        </button>
                      )}

                      {(myAssignment.status === AssignmentStatus.ACCEPTED ||
                        myAssignment.status === AssignmentStatus.CHANGES_REQUESTED) && (
                        <button
                          disabled={busyAction}
                          onClick={() =>
                            void runAction(async () => {
                              await apiFetch(`/assignments/${myAssignment.id}/progress`, {
                                method: 'PATCH',
                                body: JSON.stringify({ status: 'IN_PROGRESS' }),
                              });
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-sky-400/40 text-sky-700 dark:text-sky-300 text-xs font-semibold"
                        >
                          Mark In Progress
                        </button>
                      )}

                      {['ACCEPTED', 'IN_PROGRESS', 'CHANGES_REQUESTED'].includes(
                        myAssignment.status
                      ) && (
                        <button
                          disabled={busyAction}
                          onClick={() => setShowSubmitForm((v) => !v)}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs"
                        >
                          Submit Work for Review
                        </button>
                      )}

                      {myAssignment.status === AssignmentStatus.SUBMITTED &&
                        activePendingSubmission && (
                          <button
                            disabled={busyAction}
                            onClick={() =>
                              void runAction(async () => {
                                await apiFetch(
                                  `/submissions/${activePendingSubmission.id}/withdraw`,
                                  { method: 'POST' }
                                );
                              })
                            }
                            className="px-3 py-1.5 rounded-lg border border-amber-500/40 text-amber-600 dark:text-amber-300 text-xs font-semibold"
                          >
                            Withdraw Submission
                          </button>
                        )}
                    </div>
                  )}
                </div>

                {showSubmitForm && (
                  <form onSubmit={handleSubmitWork} className="space-y-2 pt-2 border-t border-sky-400/20">
                    <textarea
                      rows={2}
                      required
                      value={submitComment}
                      onChange={(e) => setSubmitComment(e.target.value)}
                      placeholder="Summarize what you completed for review..."
                      className="w-full p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-[11px] text-slate-500">
                        File attachments are disabled until malware scanning is configured.
                      </span>
                      <button
                        type="submit"
                        disabled={busyAction}
                        className="px-4 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs"
                      >
                        Send Submission
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Assignees Progress & Submissions */}
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Assignees & Review Progress
                  {task.completionPercentage !== null && (
                    <span className="ml-2 text-xs font-normal text-slate-500">
                      ({task.approvedAssigneesCount}/{task.activeAssigneesCount} approved •{' '}
                      {task.completionPercentage}%)
                    </span>
                  )}
                </h3>

                {task.isCreator && !task.deletedAt && (
                  <div className="flex items-center gap-2">
                    <select
                      value={addAssigneeId}
                      onChange={(e) => setAddAssigneeId(e.target.value)}
                      className="h-8 px-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 text-xs"
                    >
                      <option value="">+ Add assignee...</option>
                      {user && (
                        <option value={user.id}>{user.profile.displayName} (Self)</option>
                      )}
                      {contacts.map((c) => (
                        <option key={c.userId} value={c.userId}>
                          {c.displayName}
                        </option>
                      ))}
                    </select>
                    <button
                      disabled={!addAssigneeId || busyAction}
                      onClick={() =>
                        void runAction(async () => {
                          await apiFetch(`/tasks/${task.id}/assignments`, {
                            method: 'POST',
                            body: JSON.stringify({ assigneeUserIds: [addAssigneeId] }),
                          });
                          setAddAssigneeId('');
                        })
                      }
                      className="h-8 px-3 rounded-lg bg-sky-500 text-slate-950 font-semibold text-xs disabled:opacity-40"
                    >
                      Assign
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                {task.assignments.map((a) => (
                  <div
                    key={a.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-sky-400/15 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {a.assigneeName}
                        </span>
                        <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                          {a.status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      {task.isCreator &&
                        !task.deletedAt &&
                        !['REMOVED', 'EXPIRED', 'DECLINED'].includes(a.status) && (
                          <button
                            disabled={busyAction}
                            onClick={() =>
                              void runAction(async () => {
                                await apiFetch(`/assignments/${a.id}`, { method: 'DELETE' });
                              })
                            }
                            className="text-xs text-rose-500 hover:underline"
                          >
                            Unassign
                          </button>
                        )}
                    </div>

                    {a.submissions.length > 0 && (
                      <div className="space-y-1.5 pl-3 border-l-2 border-sky-400/30">
                        {a.submissions.map((s) => (
                          <div key={s.id} className="text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-medium text-slate-700 dark:text-slate-200">
                                Cycle {s.cycleNumber} • {s.state.replace('_', ' ')}
                              </span>
                              <span className="text-slate-400">
                                {new Date(s.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-slate-600 dark:text-slate-300 italic">“{s.comment}”</p>

                            {s.reviews.map((r) => (
                              <div
                                key={r.id}
                                className={`p-2 rounded border ${
                                  r.decision === 'APPROVED'
                                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                <strong>{r.decision}</strong> by {r.reviewerName}
                                {r.feedbackComment ? `: “${r.feedbackComment}”` : ''}
                              </div>
                            ))}

                            {task.isCreator && s.state === 'PENDING_REVIEW' && !task.deletedAt && (
                              <div className="pt-1">
                                {reviewingSubId === s.id ? (
                                  <form onSubmit={handleReviewSubmit} className="space-y-2 mt-1">
                                    <div className="flex gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setReviewDecision('APPROVED')}
                                        className={`px-2.5 py-1 rounded text-xs font-semibold ${
                                          reviewDecision === 'APPROVED'
                                            ? 'bg-emerald-500 text-slate-950'
                                            : 'bg-slate-200 dark:bg-slate-800'
                                        }`}
                                      >
                                        Approve
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setReviewDecision('RETURNED')}
                                        className={`px-2.5 py-1 rounded text-xs font-semibold ${
                                          reviewDecision === 'RETURNED'
                                            ? 'bg-amber-500 text-slate-950'
                                            : 'bg-slate-200 dark:bg-slate-800'
                                        }`}
                                      >
                                        Request Changes
                                      </button>
                                    </div>
                                    <input
                                      type="text"
                                      required={reviewDecision === 'RETURNED'}
                                      value={reviewFeedback}
                                      onChange={(e) => setReviewFeedback(e.target.value)}
                                      placeholder="Review feedback..."
                                      className="w-full h-8 px-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                                    />
                                    <div className="flex gap-2">
                                      <button
                                        type="submit"
                                        disabled={busyAction}
                                        className="px-3 py-1 rounded bg-sky-500 text-slate-950 font-semibold text-xs"
                                      >
                                        Submit Review
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setReviewingSubId(null)}
                                        className="px-2 py-1 text-xs text-slate-400"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </form>
                                ) : (
                                  <button
                                    onClick={() => {
                                      setReviewingSubId(s.id);
                                      setReviewDecision('APPROVED');
                                    }}
                                    className="px-3 py-1 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs"
                                  >
                                    Review Submission
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {task.assignments.length === 0 && (
                  <p className="text-xs text-slate-500">No assignees yet.</p>
                )}
              </div>
            </div>

            {/* Task Comments */}
            {!task.deletedAt && (
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Task Comments ({task.comments.length})
                </h3>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {task.comments.map((c) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-sky-400/10 text-xs"
                    >
                      <div className="flex items-center justify-between text-slate-500 mb-0.5">
                        <strong className="text-slate-800 dark:text-slate-200">{c.authorName}</strong>
                        <span>{new Date(c.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300">{c.content}</p>
                    </div>
                  ))}
                  {task.comments.length === 0 && (
                    <p className="text-xs text-slate-500">No comments yet.</p>
                  )}
                </div>

                {!myAssignment?.isCollaborationPaused && (
                  <form onSubmit={handlePostComment} className="flex gap-2">
                    <input
                      type="text"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Write a comment or suggest a change..."
                      className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={busyAction || !commentText.trim()}
                      className="h-9 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-xs"
                    >
                      Comment
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
