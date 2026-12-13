import React, { useEffect, useState } from 'react';
import { ContactDto, TaskDetailDto, TaskPriority, TaskVisibility } from '@taskflow/contracts';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (task: TaskDetailDto) => void;
}

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({ isOpen, onClose, onCreated }) => {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.MEDIUM);
  const [dueDate, setDueDate] = useState('');
  const [visibility, setVisibility] = useState<TaskVisibility>(TaskVisibility.FULL_PROGRESS);
  const [selectedAssigneeIds, setSelectedAssigneeIds] = useState<string[]>([]);
  const [contacts, setContacts] = useState<ContactDto[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    apiFetch<ContactDto[]>('/contacts')
      .then((res) => setContacts(res.data))
      .catch(() => setContacts([]));
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleAssignee = (userId: string) => {
    setSelectedAssigneeIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const isoDueDate = dueDate ? new Date(dueDate).toISOString() : null;
      const res = await apiFetch<TaskDetailDto>('/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          priority,
          dueDate: isoDueDate,
          visibility,
          assigneeUserIds: selectedAssigneeIds,
        }),
      });
      setTitle('');
      setDescription('');
      setPriority(TaskPriority.MEDIUM);
      setDueDate('');
      setVisibility(TaskVisibility.FULL_PROGRESS);
      setSelectedAssigneeIds([]);
      onCreated(res.data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-sky-400/20 p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Create New Task</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Assignees receive a 3-day window to accept your assignment.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Task Title *
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Audit Q4 authentication flow"
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm focus:outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline goals, acceptance criteria, and deliverables..."
              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm"
              >
                <option value={TaskPriority.LOW}>Low</option>
                <option value={TaskPriority.MEDIUM}>Medium</option>
                <option value={TaskPriority.HIGH}>High</option>
                <option value={TaskPriority.URGENT}>Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Due Date
              </label>
              <input
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Progress Visibility
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as TaskVisibility)}
                className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm"
              >
                <option value={TaskVisibility.FULL_PROGRESS}>Full Progress</option>
                <option value={TaskVisibility.SUMMARY_ONLY}>Summary Only</option>
                <option value={TaskVisibility.PRIVATE}>Private Progress</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Assign To (Accepted Contacts or Yourself)
            </label>
            <div className="space-y-1.5 max-h-40 overflow-y-auto p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-sky-400/15">
              {user && (
                <label className="flex items-center gap-2.5 p-1.5 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800/50 cursor-pointer text-sm">
                  <input
                    type="checkbox"
                    checked={selectedAssigneeIds.includes(user.id)}
                    onChange={() => toggleAssignee(user.id)}
                    className="rounded border-slate-300 text-sky-500"
                  />
                  <span className="font-medium text-slate-900 dark:text-white">
                    {user.profile.displayName} (Self-assign)
                  </span>
                </label>
              )}

              {contacts.map((c) => (
                <label
                  key={c.userId}
                  className="flex items-center justify-between gap-2.5 p-1.5 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800/50 cursor-pointer text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={selectedAssigneeIds.includes(c.userId)}
                      onChange={() => toggleAssignee(c.userId)}
                      className="rounded border-slate-300 text-sky-500"
                    />
                    <span className="text-slate-800 dark:text-slate-200">{c.displayName}</span>
                  </div>
                  <span className="text-xs text-slate-400">{c.email}</span>
                </label>
              ))}

              {contacts.length === 0 && (
                <p className="text-xs text-slate-500 px-1.5 py-1">
                  No accepted contacts yet. You can self-assign or add contacts in the Contacts tab.
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm shadow-[0_0_15px_rgba(56,189,248,0.3)]"
            >
              {busy ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
