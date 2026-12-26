import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Send, AlertTriangle, MessageCircle } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import AppIcon from "../../../src/components/ui/AppIcon";
import UserAvatar from "../../../src/components/ui/UserAvatar";
import { useToast } from "../../../src/components/ui/ToastProvider";
import { ConversationTypeBadge, ConnectedBadge } from "../../components/inquiries/ConversationTypeBadge";
import InquiryFormModal from "../../components/inquiries/InquiryFormModal";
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
import { fetchInquiryDetail, markInquiryRead, replyToInquiry } from "../../../src/api/inquiriesApi";
import { fetchConnectedUsers } from "../../../src/api/connectionsApi";
import { isAdminRole } from "../../constants/roles";
import { fetchMyProfile, fetchPublicProfileSafe } from "../../../src/api/profilesApi";
import { resolveMediaUrl } from "../../../src/utils/profileUtils";
import {
  INBOX_FILTERS,
  annotateChatThread,
  buildRoleLine,
  currentViewerId,
  dealThreadId,
  fetchInquiryThreads,
  filterUnifiedThreads,
  inquiryDetailToMessages,
  mergeUnifiedThreads,
  parseUnifiedThreadId,
  threadKindLabel,
} from "../../utils/unifiedInboxThreads";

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

function isUpstartAdminThread(thread, auth) {
  if (thread?.inquiryId && (thread.threadKind === "support" || thread.isSupport)) {
    return !isAdminRole(auth?.role, auth?.isSuperAdmin);
  }
  return Boolean(thread?.isSupport) && String(thread?.role || "").toLowerCase() === "support";
}

function roleLabel(role, isSupport) {
  if (isSupport && String(role || "").toLowerCase() === "support") return UPSTART_ADMIN_LABEL;
  const value = String(role || "").toLowerCase();
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function kindPillClass(thread) {
  const kind = thread?.threadKind || (thread?.isSupport ? "support" : "chat");
  if (kind === "deal") {
    return "border border-amber-200 bg-amber-50 text-amber-800";
  }
  if (kind === "support") {
    return "border border-blue-200 bg-blue-50 text-blue-800";
  }
  return "border border-emerald-200 bg-emerald-50 text-emerald-800";
}

function statusPillClass(status) {
  if (status === "Replied") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "Closed") return "border-slate-200 bg-slate-100 text-slate-600";
  return "border-amber-200 bg-amber-50 text-amber-700";
}

export default function MessagesInboxView({ viewParams, auth }) {
  const { showToast } = useToast();
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [filter, setFilter] = useState(viewParams?.filter || "all");
  const [dealDetail, setDealDetail] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [threadError, setThreadError] = useState("");
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [myAvatarUrl, setMyAvatarUrl] = useState(null);
  const [inquiryModalOpen, setInquiryModalOpen] = useState(false);
  const [inquiryTarget, setInquiryTarget] = useState(null);
  const bottomRef = useRef(null);
  const activeIdRef = useRef(null);
  const composerRef = useRef(null);
  const loadGen = useRef(0);
  const authRef = useRef(auth);
  authRef.current = auth;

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
      let chatResult = [];
      try {
        chatResult = await fetchInboxThreads();
      } catch (err) {
        if (!quiet) {
          showToast({
            title: "Could not load chats",
            description: err?.message || "Deal threads are still available.",
            tone: "error",
          });
        }
      }
      const inquiryThreads = await fetchInquiryThreads(authRef.current);

      // Load connected users and add as message heads if not already in threads
      let connectedUserThreads = [];
      try {
        const connectedUsers = await fetchConnectedUsers();
        const existingUserIds = new Set(
          chatResult.map(t => t.userId || t.otherUserId).filter(Boolean)
        );

        connectedUserThreads = connectedUsers
          .filter(user => !existingUserIds.has(user.userId))
          .map(user => {
            const roleStr = String(user.role || "").toLowerCase();
            const roleDisplay = roleStr.charAt(0).toUpperCase() + roleStr.slice(1);
            return {
              id: `chat-${user.userId}`,
              threadKind: "chat",
              userId: user.userId,
              displayName: user.displayName || user.username || "Connected",
              role: user.role || "user",
              avatarUrl: user.profileImageUrl,
              lastMessage: "Ready to chat",
              lastMessageAt: user.connectedAt || new Date().toISOString(),
              unreadCount: 0,
              hasUnreadOverOneHour: false,
              isSupport: false,
              usePlatformLogo: false,
              pinned: false,
              isConnected: true,
              roleLine: `${roleDisplay} · connected`,
            };
          });
      } catch (err) {
        // Silently fail if connections can't load - don't block inbox
      }

      const list = mergeUnifiedThreads(
        [...(chatResult || []).map(annotateChatThread), ...connectedUserThreads],
        inquiryThreads
      );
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
        const inquiryMatch = viewParams?.inquiryId
          ? list.find(
              (t) =>
                String(t.inquiryId) === String(viewParams.inquiryId) ||
                t.id === dealThreadId(viewParams.inquiryId)
            )
          : null;
        const prefer = viewParams?.userId
          ? list.find(
              (t) => t.threadKind === "chat" && t.userId === String(viewParams.userId)
            )
          : null;
        const support = list.find((t) => t.threadKind === "support" && !t.inquiryId);
        setActiveId(inquiryMatch?.id ?? prefer?.id ?? support?.id ?? list[0]?.id ?? null);
        if (inquiryMatch) {
          setFilter(inquiryMatch.threadKind === "support" ? "support" : "deal");
        }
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
    const existing = threads.find(
      (t) => t.threadKind === "chat" && t.userId === target
    );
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
    if (viewParams?.filter) setFilter(viewParams.filter);
  }, [viewParams?.filter]);

  useEffect(() => {
    const inquiryId = viewParams?.inquiryId;
    if (!inquiryId || loading) return;
    const deal = threads.find(
      (t) =>
        String(t.inquiryId) === String(inquiryId) || t.id === dealThreadId(inquiryId)
    );
    if (!deal) return;
    setActiveId(deal.id);
    setFilter((current) => {
      if (deal.threadKind === "support") return current === "all" ? current : "support";
      return current === "all" || current === "deal" ? current : "deal";
    });
    setMobileShowChat(true);
  }, [viewParams?.inquiryId, loading, threads]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      loadThreads({ quiet: true }).catch(() => {});
    }, 20000);
    return () => window.clearInterval(timer);
  }, []);

  const visibleThreads = useMemo(
    () => filterUnifiedThreads(threads, filter),
    [threads, filter]
  );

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

    const parsed = parseUnifiedThreadId(activeId);
    const gen = ++loadGen.current;
    setMessagesLoading(true);
    setThreadError("");
    setDealDetail(null);

    // Handle "Ready to chat" threads (connected users with no conversation yet)
    if (activeThread?.lastMessage === "Ready to chat" || activeThread?.isConnected) {
      setMessages([]);
      setMessagesLoading(false);
      return undefined;
    }

    if (parsed.kind === "deal" && parsed.inquiryId) {
      fetchInquiryDetail(parsed.inquiryId)
        .then((detail) => {
          if (loadGen.current !== gen) return;
          setDealDetail(detail);
          setMessages(inquiryDetailToMessages(detail, currentViewerId()));
          markInquiryRead(parsed.inquiryId);
          setThreads((prev) =>
            prev.map((t) =>
              t.id === activeId
                ? {
                    ...t,
                    lastMessage: detail.subject || t.lastMessage,
                    dealMeta: {
                      subject: detail.subject,
                      category: String(detail.category || "Inquiry")
                        .replace(/([a-z])([A-Z])/g, "$1 $2")
                        .replace(/[_-]+/g, " "),
                      status: detail.status,
                    },
                    unreadCount: 0,
                  }
                : t
            )
          );
        })
        .catch((err) => {
          if (loadGen.current !== gen) return;
          setMessages([]);
          setThreadError(err?.message || "Unable to load this inquiry.");
        })
        .finally(() => {
          if (loadGen.current === gen) setMessagesLoading(false);
        });
      return undefined;
    }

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

    if (parsed.kind !== "deal") {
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
    }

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
    const parsed = parseUnifiedThreadId(threadId);
    if (parsed.kind === "deal" && body.length < 1) {
      setSendError("Message is required.");
      return;
    }
    setSending(true);
    setSendError("");
    focusComposer();
    try {
      if (parsed.kind === "deal" && parsed.inquiryId) {
        const updated = await replyToInquiry(parsed.inquiryId, body);
        if (activeIdRef.current !== threadId) return;
        setDealDetail(updated);
        setMessages(inquiryDetailToMessages(updated, currentViewerId()));
        setDraft((current) => (current.trim() === body ? "" : current));
        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  lastMessage: body,
                  lastMessageAt: new Date().toISOString(),
                  unreadCount: 0,
                  dealMeta: {
                    ...(t.dealMeta || {}),
                    subject: updated.subject || t.dealMeta?.subject,
                    category: updated.category || t.dealMeta?.category,
                    status: updated.status || "Replied",
                  },
                }
              : t
          )
        );
        return;
      }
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
        title="Inbox"
        icon="message-square"
        subtitle="Direct messages, bulk order inquiries, pricing requests, and support in one place."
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
            <div className="border-b border-slate-100 px-3 py-3">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  Threads
                </p>
                <div className="relative group">
                  <button
                    type="button"
                    className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-600 hover:bg-slate-100 transition"
                  >
                    ⋯
                  </button>
                  <div className="absolute right-0 mt-1 w-40 bg-white border border-slate-200 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
                    {INBOX_FILTERS.map((item) => {
                      const selected = filter === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setFilter(item.id)}
                          className={`w-full text-left px-4 py-2 text-sm transition ${
                            selected
                              ? "bg-[#0a66c2] text-white font-semibold"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
            {visibleThreads.length === 0 ? (
              <div className="flex flex-1 items-center justify-center px-6 py-10 text-center text-sm text-slate-500">
                {filter === "all"
                  ? "No conversations yet. Upstart Support will appear here."
                  : `No ${filter} threads in this inbox.`}
              </div>
            ) : (
              <ul className="min-h-0 flex-1 overflow-y-auto">
                {visibleThreads.map((thread) => {
                  const overdue = isUnreadOverOneHour(thread);
                  const selected = thread.id === activeId;
                  const isConnected = thread.isConnected === true;
                  return (
                    <li key={thread.id}>
                      <button
                        type="button"
                        onClick={() => selectThread(thread.id)}
                        aria-current={selected ? "true" : undefined}
                        className={`flex w-full items-start gap-3 px-4 py-3 text-left transition ${
                          selected ? "bg-[#0a66c2]/8" : isConnected ? "bg-blue-50/50 hover:bg-blue-50" : "hover:bg-slate-50"
                        }`}
                      >
                        <UserAvatar
                          name={thread.displayName}
                          role={
                            isUpstartAdminThread(thread, auth) || thread.usePlatformLogo
                              ? "support"
                              : thread.role
                          }
                          imageUrl={thread.avatarUrl}
                          usePlatformLogo={
                            isUpstartAdminThread(thread, auth) || thread.usePlatformLogo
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
                            {isConnected && (
                              <ConnectedBadge />
                            )}
                            {!isConnected && (
                              <ConversationTypeBadge type={thread.type || thread.threadKind} />
                            )}
                          </div>
                          <p className={`mt-0.5 truncate text-xs ${isConnected ? "text-emerald-600 font-medium" : "text-slate-500"}`}>
                            {isConnected && thread.lastMessage?.includes("Ready to chat")
                              ? "Ready to chat"
                              : thread.lastMessage || "No messages yet"}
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
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <UserAvatar
                    name={activeThread.displayName}
                    role={
                      isUpstartAdminThread(activeThread, auth) || activeThread.usePlatformLogo
                        ? "support"
                        : activeThread.role
                    }
                    imageUrl={activeThread.avatarUrl}
                    usePlatformLogo={
                      isUpstartAdminThread(activeThread, auth) || activeThread.usePlatformLogo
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
                      {buildRoleLine(activeThread) ||
                        activeThread.roleLine ||
                        roleLabel(activeThread.role, activeThread.isSupport)}
                    </p>
                  </div>
                </div>

                {activeThread.threadKind === "deal" && (dealDetail || activeThread.dealMeta) ? (
                  <div className="mx-4 mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-3">
                    <p className="text-sm font-semibold text-slate-900">
                      {dealDetail?.subject || activeThread.dealMeta?.subject}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Category:{" "}
                      {activeThread.dealMeta?.category ||
                        String(dealDetail?.category || "Inquiry")
                          .replace(/([a-z])([A-Z])/g, "$1 $2")
                          .replace(/[_-]+/g, " ")}
                    </p>
                    <span
                      className={`mt-2 inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusPillClass(
                        dealDetail?.status || activeThread.dealMeta?.status
                      )}`}
                    >
                      {dealDetail?.status || activeThread.dealMeta?.status || "Open"}
                    </span>
                  </div>
                ) : null}

                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
                  {messagesLoading ? (
                    <LoadingInline label="Loading conversation…" />
                  ) : threadError ? (
                    <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                      {threadError}
                    </p>
                  ) : messages.length === 0 ? (
                    <p className="py-10 text-center text-sm text-slate-500">
                      {isUpstartAdminThread(activeThread, auth)
                        ? "Ask Upstart Admin a question. Admins receive it as an in-platform query."
                        : activeThread?.isConnected
                          ? "Start a conversation. Send your first message!"
                          : "No messages yet. Say hello."}
                    </p>
                  ) : (
                    messages.map((msg) => {
                      // Admin viewing a support query → own bubbles use Upstart logo.
                      // User viewing Upstart Admin → their peer bubbles use the logo.
                      const peerIsPlatform =
                        isUpstartAdminThread(activeThread, auth) ||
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
                      <Send className="h-4 w-4" />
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

      {inquiryModalOpen && inquiryTarget && (
        <InquiryFormModal
          toUserId={inquiryTarget.userId}
          toName={inquiryTarget.displayName}
          onClose={() => {
            setInquiryModalOpen(false);
            setInquiryTarget(null);
          }}
          onInquiryCreated={() => {
            loadThreads({ quiet: true }).catch(() => {});
          }}
        />
      )}
    </div>
  );
}
