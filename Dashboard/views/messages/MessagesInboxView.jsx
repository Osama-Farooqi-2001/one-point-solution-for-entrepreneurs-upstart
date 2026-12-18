import React, { useEffect, useMemo, useRef, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import AppIcon from "../../../src/components/ui/AppIcon";
import UserAvatar from "../../../src/components/ui/UserAvatar";
import { useToast } from "../../../src/components/ui/ToastProvider";
import {
  fetchInboxThreads,
  fetchThreadMessages,
  sendThreadMessage,
  startConversation,
  markConversationRead,
  isUnreadOverOneHour,
  MESSAGE_MAX_LENGTH,
  UPSTART_ADMIN_LABEL,
  UPSTART_LOGO_SRC,
} from "../../../src/api/messagesApi";
import { fetchMyProfile, fetchPublicProfileSafe } from "../../../src/api/profilesApi";
import { resolveMediaUrl } from "../../../src/utils/profileUtils";

function formatTime(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function isUpstartAdminThread(thread) {
  return Boolean(thread?.isSupport) && String(thread?.role || "").toLowerCase() === "support";
}

function roleLabel(role, isSupport) {
  if (isSupport && String(role || "").toLowerCase() === "support") return UPSTART_ADMIN_LABEL;
  const value = String(role || "").toLowerCase();
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function MessagesInboxView({ viewParams }) {
  const { showToast } = useToast();
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [threadError, setThreadError] = useState("");
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [myAvatarUrl, setMyAvatarUrl] = useState(null);
  const bottomRef = useRef(null);
  const activeIdRef = useRef(null);
  const composerRef = useRef(null);
  const loadGen = useRef(0);

  const focusComposer = () => {
    const el = composerRef.current;
    if (!el || el.offsetParent === null) return;
    el.focus();
  };

  useEffect(() => {
    let cancelled = false;
    fetchMyProfile()
      .then((profile) => {
        if (cancelled) return;
        setMyAvatarUrl(
          profile?.profileImageUrl ||
            profile?.avatarUrl ||
            profile?.profilePictureUrl ||
            null
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const loadThreads = async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    try {
      const list = await fetchInboxThreads();
      setThreads(list);
      return list;
    } catch (err) {
      if (!quiet) {
        setThreads([]);
        showToast({
          title: "Could not load inbox",
          description: err?.message || "Please try again.",
          tone: "error",
        });
      }
      throw err;
    } finally {
      if (!quiet) setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    loadThreads()
      .then((list) => {
        if (cancelled) return;
        const prefer = viewParams?.userId
          ? list.find((t) => t.userId === String(viewParams.userId))
          : null;
        const support = list.find((t) => t.isSupport);
        setActiveId(prefer?.id ?? support?.id ?? list[0]?.id ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Initial load only — deep-link handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const target = String(viewParams?.userId || "").trim();
    if (!target || loading) return undefined;
    const existing = threads.find((t) => t.userId === target);
    if (existing) {
      setActiveId(existing.id);
      setMobileShowChat(true);
      return undefined;
    }

    let cancelled = false;
    startConversation(target)
      .then((detail) => {
        if (cancelled || !detail?.id) return;
        return loadThreads({ quiet: true }).then(() => {
          if (!cancelled) {
            setActiveId(String(detail.id));
            setMobileShowChat(true);
          }
        });
      })
      .catch((err) => {
        if (cancelled) return;
        showToast({
          title: "Connect first",
          description:
            err?.message || "You can message this user after you are connected.",
          tone: "error",
        });
        const support = threads.find((t) => t.isSupport);
        if (support) setActiveId(support.id);
      });
    return () => {
      cancelled = true;
    };
  }, [viewParams?.userId, loading]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      loadThreads({ quiet: true }).catch(() => {});
    }, 20000);
    return () => window.clearInterval(timer);
  }, []);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) ?? null,
    [threads, activeId]
  );

  useEffect(() => {
    activeIdRef.current = activeId;
    if (!activeId) {
      setMessages([]);
      setThreadError("");
      return undefined;
    }

    const gen = ++loadGen.current;
    setMessagesLoading(true);
    setThreadError("");
    fetchThreadMessages(activeId)
      .then(async (detail) => {
        if (loadGen.current !== gen) return;
        const rows = Array.isArray(detail) ? detail : detail?.messages || [];
        setMessages(rows);

        let peerAvatar =
          detail && !Array.isArray(detail) && !detail.usePlatformLogo
            ? detail.otherAvatarUrl || null
            : null;

        const peerUserId =
          (detail && !Array.isArray(detail) && detail.otherUserId) || "";

        // If messaging payload omitted the peer photo, pull it from their public profile.
        if (
          detail &&
          !Array.isArray(detail) &&
          !detail.usePlatformLogo &&
          !peerAvatar &&
          peerUserId
        ) {
          try {
            const profile = await fetchPublicProfileSafe(peerUserId);
            const raw =
              profile?.profileImageUrl ||
              profile?.avatarUrl ||
              profile?.profilePictureUrl ||
              null;
            peerAvatar = resolveMediaUrl(raw) || raw || null;
          } catch {
            /* keep initials if profile photo unavailable */
          }
        }

        if (loadGen.current !== gen) return;

        if (detail && !Array.isArray(detail)) {
          setThreads((prev) =>
            prev.map((t) => {
              if (t.id !== activeId) return t;
              const nextAvatar = detail.usePlatformLogo
                ? UPSTART_LOGO_SRC
                : peerAvatar || detail.otherAvatarUrl || t.avatarUrl || null;
              return {
                ...t,
                avatarUrl: nextAvatar,
                usePlatformLogo: Boolean(detail.usePlatformLogo),
                displayName: detail.otherDisplayName || t.displayName,
                role: detail.otherRole || t.role,
                isSupport: detail.isSupport ?? t.isSupport,
                userId: detail.otherUserId || t.userId,
              };
            })
          );

          if (peerAvatar) {
            setMessages((prev) =>
              prev.map((m) =>
                !m.mine && !m.senderIsPlatform && !m.senderAvatarUrl
                  ? { ...m, senderAvatarUrl: peerAvatar }
                  : m
              )
            );
          }
        }
      })
      .catch((err) => {
        if (loadGen.current !== gen) return;
        setMessages([]);
        setThreadError(err?.message || "Unable to load conversation.");
      })
      .finally(() => {
        if (loadGen.current === gen) setMessagesLoading(false);
      });

    markConversationRead(activeId)
      .then(() => {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === activeId
              ? { ...t, unreadCount: 0, hasUnreadOverOneHour: false }
              : t
          )
        );
      })
      .catch(() => {});

    return undefined;
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, messagesLoading, activeId]);

  useEffect(() => {
    if (!activeId) return undefined;
    const id = window.requestAnimationFrame(() => focusComposer());
    return () => window.cancelAnimationFrame(id);
  }, [activeId, mobileShowChat]);

  const selectThread = (id) => {
    setActiveId(id);
    setMobileShowChat(true);
    setSendError("");
    setDraft("");
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !activeId || sending) {
      focusComposer();
      return;
    }
    const threadId = activeId;
    setSending(true);
    setSendError("");
    focusComposer();
    try {
      const msg = await sendThreadMessage(threadId, body);
      if (activeIdRef.current !== threadId) return;
      setMessages((prev) => [...prev, msg]);
      setDraft((current) => (current.trim() === body ? "" : current));
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? { ...t, lastMessage: body, lastMessageAt: msg.sentAt, unreadCount: 0 }
            : t
        )
      );
    } catch (err) {
      setSendError(err?.message || "Message could not be sent.");
      showToast({
        title: "Send failed",
        description: err?.message || "Message could not be sent.",
        tone: "error",
      });
    } finally {
      setSending(false);
      window.requestAnimationFrame(() => focusComposer());
    }
  };

  const onComposerKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  };

  const onInboxKeyDown = (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) {
      return;
    }
    if (event.key.length !== 1) return;
    const target = event.target;
    if (target === composerRef.current) return;
    if (
      target instanceof Element &&
      target.closest("input, textarea, select, [contenteditable='true']")
    ) {
      return;
    }
    if (composerRef.current?.offsetParent === null) return;
    event.preventDefault();
    setDraft((prev) => (prev + event.key).slice(0, MESSAGE_MAX_LENGTH));
    focusComposer();
  };

  const remaining = MESSAGE_MAX_LENGTH - draft.length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader
        title="Messages"
        icon="message-square"
        subtitle=""
      />

      {loading ? (
        <LoadingInline label="Loading inbox…" />
      ) : (
        <div
          onKeyDown={onInboxKeyDown}
          className="flex h-[calc(100svh-12.5rem)] min-h-[22rem] max-h-[calc(100svh-8rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:min-h-[28rem] md:h-[calc(100svh-11rem)]"
        >
          <div
            className={`w-full shrink-0 border-slate-200 md:w-[280px] md:border-r lg:w-[320px] ${
              mobileShowChat ? "hidden md:flex md:flex-col" : "flex flex-col"
            }`}
          >
            <div className="border-b border-slate-100 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Inbox
              </p>
            </div>
            {threads.length === 0 ? (
              <div className="flex flex-1 items-center justify-center px-6 py-10 text-center text-sm text-slate-500">
                No conversations yet. Upstart Admin will appear here for platform queries.
              </div>
            ) : (
              <ul className="min-h-0 flex-1 overflow-y-auto">
                {threads.map((thread) => {
                  const overdue = isUnreadOverOneHour(thread);
                  const selected = thread.id === activeId;
                  return (
                    <li key={thread.id}>
                      <button
                        type="button"
                        onClick={() => selectThread(thread.id)}
                        aria-current={selected ? "true" : undefined}
                        className={`flex w-full items-start gap-3 px-4 py-3 text-left transition ${
                          selected ? "bg-[#0a66c2]/8" : "hover:bg-slate-50"
                        }`}
                      >
                        <UserAvatar
                          name={thread.displayName}
                          role={
                            isUpstartAdminThread(thread) || thread.usePlatformLogo
                              ? "support"
                              : thread.role
                          }
                          imageUrl={thread.avatarUrl}
                          usePlatformLogo={
                            isUpstartAdminThread(thread) || thread.usePlatformLogo
                          }
                          size="sm"
                          shape="circle"
                          showVerifiedBadge={false}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {thread.pinned ? (
                              <AppIcon
                                name="pin"
                                size="sm"
                                className="!h-3 !w-3 text-amber-500"
                              />
                            ) : null}
                            <span className="truncate text-sm font-semibold text-slate-900">
                              {thread.displayName}
                            </span>
                            {isUpstartAdminThread(thread) ? (
                              <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                                Admin
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {thread.lastMessage || "No messages yet"}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {thread.unreadCount > 0 ? (
                              <span className="rounded-full bg-[#0a66c2] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                {thread.unreadCount}
                              </span>
                            ) : null}
                            {overdue ? (
                              <span className="inline-flex items-center gap-0.5 rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                                <AppIcon
                                  name="alert-triangle"
                                  size="sm"
                                  className="!h-3 !w-3"
                                />
                                Unread &gt; 1 hr
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div
            className={`min-w-0 flex-1 flex-col ${
              mobileShowChat ? "flex" : "hidden md:flex"
            }`}
          >
            {activeThread ? (
              <>
                <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 md:hidden"
                    onClick={() => setMobileShowChat(false)}
                    aria-label="Back to inbox"
                  >
                    <AppIcon name="chevron-left" size="sm" />
                  </button>
                  <UserAvatar
                    name={activeThread.displayName}
                    role={
                      isUpstartAdminThread(activeThread) || activeThread.usePlatformLogo
                        ? "support"
                        : activeThread.role
                    }
                    imageUrl={activeThread.avatarUrl}
                    usePlatformLogo={
                      isUpstartAdminThread(activeThread) || activeThread.usePlatformLogo
                    }
                    size="sm"
                    shape="circle"
                    showVerifiedBadge={false}
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {activeThread.displayName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {roleLabel(activeThread.role, activeThread.isSupport)}
                    </p>
                  </div>
                </div>

                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
                  {messagesLoading ? (
                    <LoadingInline label="Loading conversation…" />
                  ) : threadError ? (
                    <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                      {threadError}
                    </p>
                  ) : messages.length === 0 ? (
                    <p className="py-10 text-center text-sm text-slate-500">
                      {isUpstartAdminThread(activeThread)
                        ? "Ask Upstart Admin a question. Admins receive it as an in-platform query."
                        : "No messages yet. Say hello."}
                    </p>
                  ) : (
                    messages.map((msg) => {
                      // Admin viewing a support query → own bubbles use Upstart logo.
                      // User viewing Upstart Admin → their peer bubbles use the logo.
                      const peerIsPlatform =
                        isUpstartAdminThread(activeThread) ||
                        Boolean(activeThread.usePlatformLogo);
                      const viewerIsPlatformAdmin =
                        Boolean(activeThread.isSupport) && !peerIsPlatform;
                      const mineUsesLogo =
                        Boolean(msg.senderIsPlatform) ||
                        (msg.mine && viewerIsPlatformAdmin);
                      const otherUsesLogo =
                        !msg.mine &&
                        (Boolean(msg.senderIsPlatform) || peerIsPlatform);

                      const threadPeerPhoto =
                        activeThread.avatarUrl &&
                        activeThread.avatarUrl !== UPSTART_LOGO_SRC
                          ? activeThread.avatarUrl
                          : null;
                      const otherPhoto =
                        (msg.senderAvatarUrl &&
                        msg.senderAvatarUrl !== UPSTART_LOGO_SRC
                          ? msg.senderAvatarUrl
                          : null) || threadPeerPhoto;
                      const myPhoto =
                        (msg.senderAvatarUrl &&
                        msg.senderAvatarUrl !== UPSTART_LOGO_SRC
                          ? msg.senderAvatarUrl
                          : null) || myAvatarUrl;

                      return (
                        <div
                          key={msg.id}
                          className={`flex items-end gap-2 ${
                            msg.mine ? "justify-end" : "justify-start"
                          }`}
                        >
                          {!msg.mine ? (
                            <UserAvatar
                              name={activeThread.displayName}
                              role={otherUsesLogo ? "support" : activeThread.role}
                              imageUrl={
                                otherUsesLogo ? UPSTART_LOGO_SRC : otherPhoto
                              }
                              usePlatformLogo={otherUsesLogo}
                              size="sm"
                              shape="circle"
                              showVerifiedBadge={false}
                              className="mb-0.5"
                            />
                          ) : null}
                          <div
                            className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${
                              msg.mine
                                ? "bg-[#0a66c2] text-white"
                                : "bg-slate-100 text-slate-800"
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                            <p
                              className={`mt-1 text-[10px] ${
                                msg.mine ? "text-white/70" : "text-slate-400"
                              }`}
                            >
                              {formatTime(msg.sentAt)}
                            </p>
                          </div>
                          {msg.mine ? (
                            <UserAvatar
                              name={mineUsesLogo ? UPSTART_ADMIN_LABEL : "You"}
                              role={mineUsesLogo ? "support" : undefined}
                              imageUrl={
                                mineUsesLogo ? UPSTART_LOGO_SRC : myPhoto
                              }
                              usePlatformLogo={mineUsesLogo}
                              size="sm"
                              shape="circle"
                              showVerifiedBadge={false}
                              className="mb-0.5"
                            />
                          ) : null}
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                <form
                  onSubmit={handleSend}
                  className="space-y-2 border-t border-slate-100 p-3"
                >
                  {sendError ? (
                    <p className="text-xs font-medium text-rose-600">{sendError}</p>
                  ) : null}
                  <div className="flex items-end gap-2">
                    <label className="sr-only" htmlFor="message-composer">
                      Write a message
                    </label>
                    <textarea
                      ref={composerRef}
                      id="message-composer"
                      value={draft}
                      maxLength={MESSAGE_MAX_LENGTH}
                      rows={1}
                      autoFocus
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={onComposerKeyDown}
                      placeholder="Write a message…"
                      className="max-h-32 min-h-[2.5rem] min-w-0 flex-1 resize-none rounded-2xl border border-slate-300 px-4 py-2 text-sm focus:border-[#0a66c2] focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
                    />
                    <button
                      type="submit"
                      disabled={sending || !draft.trim()}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0a66c2] px-4 text-sm font-semibold text-white hover:bg-[#004182] disabled:opacity-50"
                    >
                      <AppIcon name="send" size="sm" />
                      Send
                    </button>
                  </div>
                  <p className="text-right text-[10px] text-slate-400">
                    {remaining.toLocaleString()} left
                  </p>
                </form>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
                Select a conversation
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
