import React, { useCallback, useEffect, useState } from 'react';
import { ContactDto, ConversationDto, MessageDto } from '@taskflow/contracts';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface MessagesPageProps {
  initialConversationId?: string | null;
  refreshTrigger: number;
}

export const MessagesPage: React.FC<MessagesPageProps> = ({
  initialConversationId,
  refreshTrigger,
}) => {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<ConversationDto[]>([]);
  const [contacts, setContacts] = useState<ContactDto[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(
    initialConversationId || null
  );
  const [messages, setMessages] = useState<MessageDto[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    setLoading(true);
    try {
      const [convRes, contactsRes] = await Promise.all([
        apiFetch<ConversationDto[]>('/conversations'),
        apiFetch<ContactDto[]>('/contacts'),
      ]);
      setConversations(convRes.data);
      setContacts(contactsRes.data);

      setSelectedConvId((prev) => {
        if (initialConversationId && convRes.data.some((c) => c.id === initialConversationId)) {
          return initialConversationId;
        }
        if (prev && convRes.data.some((c) => c.id === prev)) return prev;
        return convRes.data[0]?.id || null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversations');
    } finally {
      setLoading(false);
    }
  }, [initialConversationId]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations, refreshTrigger]);

  const loadMessages = useCallback(async (convId: string) => {
    try {
      const res = await apiFetch<MessageDto[]>(`/conversations/${convId}/messages`);
      setMessages(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages');
    }
  }, []);

  useEffect(() => {
    if (!selectedConvId) {
      setMessages([]);
      return;
    }
    void loadMessages(selectedConvId);
  }, [selectedConvId, loadMessages]);

  const handleStartWithContact = async (userId: string) => {
    if (!userId) return;
    setError(null);
    try {
      const res = await apiFetch<ConversationDto>('/conversations', {
        method: 'POST',
        body: JSON.stringify({ participantUserId: userId }),
      });
      await loadConversations();
      setSelectedConvId(res.data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cannot start conversation');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConvId || !messageInput.trim()) return;
    setSending(true);
    setError(null);
    try {
      const res = await apiFetch<MessageDto>(`/conversations/${selectedConvId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: messageInput }),
      });
      setMessages((prev) => [...prev, res.data]);
      setMessageInput('');
      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const selectedConv = conversations.find((c) => c.id === selectedConvId) || null;

  return (
    <div className="pt-5 pb-12 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Messages</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Direct collaboration with accepted contacts. Messages are immutable once sent.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[520px]">
        {/* Left pane: Conversations */}
        <div className="lg:col-span-4 rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 p-3 flex flex-col gap-3">
          <div>
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  void handleStartWithContact(e.target.value);
                  e.target.value = '';
                }
              }}
              className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-xs"
            >
              <option value="">+ Start conversation with contact...</option>
              {contacts.map((c) => (
                <option key={c.userId} value={c.userId}>
                  {c.displayName} ({c.email})
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5">
            {loading && conversations.length === 0 ? (
              <p className="text-xs text-slate-500 p-2">Loading conversations...</p>
            ) : conversations.length === 0 ? (
              <p className="text-xs text-slate-500 p-2">
                No conversations yet. Select an accepted contact above to start messaging.
              </p>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === selectedConvId;
                return (
                  <button
                    key={conv.id}
                    onClick={() => setSelectedConvId(conv.id)}
                    className={`w-full p-3 rounded-lg text-left border transition-all ${
                      isSelected
                        ? 'bg-sky-500/15 border-sky-400/40'
                        : 'bg-slate-50/70 dark:bg-slate-950/40 border-transparent hover:border-slate-200 dark:hover:border-sky-400/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {conv.otherParticipant.displayName}
                      </p>
                      {!conv.canSendMessages && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300">
                          Read-only
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {conv.lastMessage ? conv.lastMessage.content : 'No messages yet'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right pane: Message Thread */}
        <div className="lg:col-span-8 rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-sky-400/15 flex flex-col overflow-hidden">
          {selectedConv ? (
            <>
              <div className="px-4 py-3 border-b border-slate-200 dark:border-sky-400/10 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedConv.otherParticipant.displayName}
                  </h2>
                  <p className="text-xs text-slate-500">{selectedConv.otherParticipant.email}</p>
                </div>
              </div>

              <div className="flex-1 p-4 overflow-y-auto space-y-3 max-h-[400px]">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-10">
                    Say hello to start this conversation!
                  </p>
                ) : (
                  messages.map((m) => {
                    const isMine = m.senderId === user?.id;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-xl px-3.5 py-2 text-sm ${
                            isMine
                              ? 'bg-sky-500 text-slate-950 font-medium'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{m.content}</p>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-0.5 px-1">
                          {m.senderName} • {new Date(m.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              {selectedConv.canSendMessages ? (
                <form
                  onSubmit={handleSendMessage}
                  className="p-3 border-t border-slate-200 dark:border-sky-400/10 flex gap-2"
                >
                  <input
                    type="text"
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-400/20 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={sending || !messageInput.trim()}
                    className="h-10 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-xs"
                  >
                    Send
                  </button>
                </form>
              ) : (
                <div className="p-3 border-t border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs">
                  Contact removed — messaging is disabled until you reconnect. Historical messages remain preserved.
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-10 text-sm text-slate-500">
              Select a conversation to view messages.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
