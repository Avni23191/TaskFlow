import React, { useCallback, useEffect, useState } from 'react';
import { ContactDto, ContactRequestDto, ConversationDto } from '@taskflow/contracts';
import { apiFetch } from '../lib/api';

interface ContactsPageProps {
  refreshTrigger: number;
  onStartConversation: (conversationId: string) => void;
  onDataChanged: () => void;
}

interface SearchResultUser {
  userId: string;
  displayName: string;
  email: string;
  relationship: 'CONNECTED' | 'PENDING' | 'NONE';
}

export const ContactsPage: React.FC<ContactsPageProps> = ({
  refreshTrigger,
  onStartConversation,
  onDataChanged,
}) => {
  const [contacts, setContacts] = useState<ContactDto[]>([]);
  const [requests, setRequests] = useState<ContactRequestDto[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResultUser[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const loadContacts = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, rRes] = await Promise.all([
        apiFetch<ContactDto[]>('/contacts'),
        apiFetch<ContactRequestDto[]>('/contact-requests'),
      ]);
      setContacts(cRes.data);
      setRequests(rRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load contacts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadContacts();
  }, [loadContacts, refreshTrigger]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<SearchResultUser[]>(`/contacts/search?q=${encodeURIComponent(q)}`)
        .then((res) => setSearchResults(res.data))
        .catch(() => setSearchResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const sendRequest = async (email: string) => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await apiFetch('/contact-requests', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setInviteEmail('');
      setSearchQuery('');
      setSearchResults([]);
      setInfo(`Contact request sent to ${email}.`);
      await loadContacts();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send request');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestAction = async (id: string, action: 'accept' | 'reject' | 'cancel') => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/contact-requests/${id}/${action}`, { method: 'POST' });
      await loadContacts();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveContact = async (contactId: string, name: string) => {
    if (
      !window.confirm(
        `Remove ${name} from your contacts? Existing task assignments and message history will remain preserved.`
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ message: string }>(`/contacts/${contactId}`, {
        method: 'DELETE',
      });
      setInfo(res.data.message);
      await loadContacts();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove contact');
    } finally {
      setBusy(false);
    }
  };

  const handleMessageContact = async (userId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<ConversationDto>('/conversations', {
        method: 'POST',
        body: JSON.stringify({ participantUserId: userId }),
      });
      onStartConversation(res.data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start conversation');
    } finally {
      setBusy(false);
    }
  };

  const incoming = requests.filter((r) => r.direction === 'INCOMING');
  const outgoing = requests.filter((r) => r.direction === 'OUTGOING');

  return (
    <div className="pt-5 pb-12 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Contacts</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Accept contacts to assign tasks and start conversations. Removing a contact preserves historical records.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs">
          {error}
        </div>
      )}
      {info && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs">
          {info}
        </div>
      )}

      {/* Add / Search Contact */}
      <section className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-4 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Add a Contact
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendRequest(inviteEmail);
            }}
            className="flex gap-2"
          >
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Send request by exact email..."
              className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="h-9 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs"
            >
              Send Request
            </button>
          </form>

          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Or search verified TaskFlow users by name..."
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-xs"
            />
            {searchResults.length > 0 && (
              <div className="mt-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-sky-400/20 divide-y divide-slate-200 dark:divide-slate-800 shadow-lg">
                {searchResults.map((u) => (
                  <div key={u.userId} className="p-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {u.displayName}
                      </p>
                      <p className="text-slate-500">{u.email}</p>
                    </div>
                    {u.relationship === 'CONNECTED' ? (
                      <span className="text-emerald-500 font-medium">Connected</span>
                    ) : u.relationship === 'PENDING' ? (
                      <span className="text-amber-500 font-medium">Pending</span>
                    ) : (
                      <button
                        disabled={busy}
                        onClick={() => void sendRequest(u.email)}
                        className="px-2.5 py-1 rounded bg-sky-500 text-slate-950 font-semibold"
                      >
                        Add
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Incoming & Outgoing Requests */}
      {(incoming.length > 0 || outgoing.length > 0) && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Incoming Requests ({incoming.length})
            </h2>
            {incoming.length === 0 ? (
              <p className="text-xs text-slate-500">No incoming contact requests.</p>
            ) : (
              incoming.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-sky-400/15 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {r.senderName}
                    </p>
                    <p className="text-xs text-slate-500">{r.senderEmail}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      disabled={busy}
                      onClick={() => void handleRequestAction(r.id, 'accept')}
                      className="px-3 py-1 rounded-md bg-emerald-500 text-slate-950 font-semibold text-xs"
                    >
                      Accept
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => void handleRequestAction(r.id, 'reject')}
                      className="px-3 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-xs"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Outgoing Pending Requests ({outgoing.length})
            </h2>
            {outgoing.length === 0 ? (
              <p className="text-xs text-slate-500">No outgoing pending requests.</p>
            ) : (
              outgoing.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-sky-400/15 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {r.recipientName}
                    </p>
                    <p className="text-xs text-slate-500">{r.recipientEmail}</p>
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => void handleRequestAction(r.id, 'cancel')}
                    className="px-3 py-1 rounded-md border border-rose-500/30 text-rose-500 text-xs font-medium"
                  >
                    Cancel
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* Accepted Contacts */}
      <section className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-4 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Accepted Contacts ({contacts.length})
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading contacts...</p>
        ) : contacts.length === 0 ? (
          <p className="text-xs text-slate-500">You have no accepted contacts yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {contacts.map((c) => (
              <div
                key={c.contactId}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-sky-400/15 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {c.displayName}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{c.email}</p>
                  {c.bio && (
                    <p className="text-xs text-slate-400 truncate mt-0.5">{c.bio}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    disabled={busy}
                    onClick={() => void handleMessageContact(c.userId)}
                    className="h-8 px-3 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-700 dark:text-sky-300 text-xs font-semibold"
                  >
                    Message
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleRemoveContact(c.contactId, c.displayName)}
                    className="h-8 px-2.5 rounded-lg border border-rose-500/30 text-rose-500 text-xs"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
