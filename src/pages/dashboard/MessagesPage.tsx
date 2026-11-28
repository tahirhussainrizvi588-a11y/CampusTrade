import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { FallbackImage } from '@/src/components/ui/FallbackImage';
import { VerifiedBadge } from '@/src/components/ui/VerifiedBadge';
import { useAuth } from '@/src/context/AuthContext';
import { useNotifications } from '@/src/context/NotificationContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { supabase } from '@/src/lib/supabase';
import { messageSchema } from '@/src/lib/validation';
import {
  fetchConversations,
  fetchMessages,
  markConversationAsRead,
  sendMessage,
} from '@/src/services/messagingService';
import type { Conversation, Message } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';
import { formatRelativeTime } from '@/src/utils/format';

export default function MessagesPage() {
  useDocumentTitle('Messages');
  const { user } = useAuth();
  const { refreshUnreadMessages } = useNotifications();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedId = searchParams.get('conversation') ?? '';

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    if (!user?.id) return;
    try {
      const list = await fetchConversations(user.id);
      setConversations(list);
      if (!selectedId && list.length > 0) {
        setSearchParams({ conversation: list[0].id }, { replace: true });
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoadingConvs(false);
    }
  }, [user?.id, selectedId, setSearchParams]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadMessages = useCallback(
    async (convId: string) => {
      if (!convId || !user?.id) return;
      setLoadingMsgs(true);
      try {
        const list = await fetchMessages(convId);
        setMessages(list);
        await markConversationAsRead(convId, user.id);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unread_count: 0 } : c))
        );
        refreshUnreadMessages();
      } catch (err) {
        showToast('error', 'Could not load messages', getFriendlyErrorMessage(err));
      } finally {
        setLoadingMsgs(false);
      }
    },
    [user?.id, refreshUnreadMessages, showToast]
  );

  useEffect(() => {
    if (selectedId) {
      loadMessages(selectedId);
    } else {
      setMessages([]);
    }
  }, [selectedId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Real-time messages subscription
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`messages-live-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const newMsg = payload.new as Message;
          if (newMsg.conversation_id === selectedId) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === newMsg.id)) return prev;
              return [...prev, newMsg];
            });
            if (newMsg.sender_id !== user.id) {
              markConversationAsRead(selectedId, user.id).then(() => refreshUnreadMessages());
            }
          }
          loadConversations();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, selectedId, loadConversations, refreshUnreadMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !selectedId) return;

    const parsed = messageSchema.safeParse({ content: draft });
    if (!parsed.success) {
      showToast('error', parsed.error.issues[0]?.message ?? 'Message cannot be empty');
      return;
    }

    setSending(true);
    try {
      const sentMsg = await sendMessage(selectedId, user.id, parsed.data.content);
      setMessages((prev) => (prev.some((m) => m.id === sentMsg.id) ? prev : [...prev, sentMsg]));
      setDraft('');
      loadConversations();
    } catch (err) {
      showToast('error', 'Message failed to send', getFriendlyErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const activeConversation = conversations.find((c) => c.id === selectedId) ?? null;
  const activePeer =
    activeConversation && user
      ? activeConversation.buyer_id === user.id
        ? activeConversation.seller
        : activeConversation.buyer
      : null;

  if (error) {
    return <ErrorState message={error} onRetry={loadConversations} />;
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Messages</h1>
        <p className="mt-1 text-sm text-slate-600">
          Real-time chat with buyers and sellers on CampusTrade.
        </p>
      </div>

      {!loadingConvs && conversations.length === 0 ? (
        <EmptyState
          title="No conversations yet"
          description="Open any listing and click Message Seller to start chatting safely."
          actionLabel="Browse Listings"
          actionTo="/browse"
        />
      ) : (
        <div className="grid min-h-[540px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white md:grid-cols-12">
          {/* Conversations List */}
          <div className="border-b border-slate-200 md:col-span-4 md:border-b-0 md:border-r">
            <div className="divide-y divide-slate-100 max-h-[260px] md:max-h-[580px] overflow-y-auto">
              {loadingConvs ? (
                <div className="p-4 text-xs text-slate-500">Loading conversations...</div>
              ) : (
                conversations.map((conv) => {
                  const peer = conv.buyer_id === user?.id ? conv.seller : conv.buyer;
                  const active = conv.id === selectedId;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => setSearchParams({ conversation: conv.id })}
                      className={`flex w-full items-start gap-3 p-4 text-left transition-colors ${
                        active ? 'bg-emerald-50/70' : 'hover:bg-stone-50'
                      }`}
                    >
                      <FallbackImage
                        src={peer?.avatar_url}
                        alt={peer?.full_name ?? 'Student'}
                        className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {peer?.full_name ?? 'Student'}
                          </span>
                          <span className="shrink-0 text-[11px] text-slate-400">
                            {formatRelativeTime(conv.last_message_at)}
                          </span>
                        </div>
                        {conv.product && (
                          <p className="truncate text-xs font-medium text-emerald-800">
                            {conv.product.title}
                          </p>
                        )}
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <p className="truncate text-xs text-slate-500">
                            {conv.last_message_preview || 'No messages yet'}
                          </p>
                          {(conv.unread_count ?? 0) > 0 && (
                            <span className="shrink-0 rounded-full bg-emerald-800 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                              {conv.unread_count}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Thread */}
          <div className="flex flex-col md:col-span-8">
            {activeConversation ? (
              <>
                <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <FallbackImage
                      src={activePeer?.avatar_url}
                      alt={activePeer?.full_name ?? 'Student'}
                      className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Link
                          to={activePeer ? `/profile/${activePeer.id}` : '#'}
                          className="truncate text-sm font-semibold text-slate-900 hover:underline"
                        >
                          {activePeer?.full_name ?? 'Student'}
                        </Link>
                        <VerifiedBadge status={activePeer?.verification_status} showLabel={false} />
                      </div>
                      {activeConversation.product && (
                        <Link
                          to={`/products/${activeConversation.product.id}`}
                          className="block truncate text-xs text-emerald-800 hover:underline"
                        >
                          Listing: {activeConversation.product.title}
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto bg-stone-50/50 p-5 max-h-[380px] md:max-h-[420px]">
                  {loadingMsgs ? (
                    <p className="text-xs text-slate-500">Loading messages...</p>
                  ) : messages.length === 0 ? (
                    <p className="text-center text-xs text-slate-500 py-8">
                      Say hello and ask about item availability or a campus meetup spot.
                    </p>
                  ) : (
                    messages.map((msg) => {
                      const mine = msg.sender_id === user?.id;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                              mine
                                ? 'bg-emerald-800 text-white'
                                : 'border border-slate-200 bg-white text-slate-900'
                            }`}
                          >
                            {msg.content}
                          </div>
                          <span className="mt-1 text-[11px] text-slate-400">
                            {formatRelativeTime(msg.created_at)}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                <form
                  onSubmit={handleSend}
                  className="flex items-center gap-2 border-t border-slate-200 bg-white p-3.5"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message..."
                    aria-label="Write a message"
                    className="h-11 flex-1 rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    aria-label="Send message"
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-500">
                Select a conversation to view messages.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
