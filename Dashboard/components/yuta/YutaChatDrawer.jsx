import React, { useEffect, useMemo, useRef, useState } from "react";
import AppIcon from "../../../src/components/ui/AppIcon";
import { sendYutaMessage } from "../../../src/api/yutaApi";
import { getApiErrorMessage } from "../../../src/api/authApi";
import { isAdminRole, normalizeRole, ROLES } from "../../constants/roles";
import { VIEW_KEYS } from "../../constants/views";
import { useDashboardNavigationContext } from "../../context/DashboardNavigationContext";
import YutaMatchCard from "./YutaMatchCard";
import {
  buildYutaApiHistory,
  isUnsafeYutaMessage,
  YUTA_SAFETY_MESSAGE,
} from "./yutaSafety";

/** Default Yuta avatar (shared across launcher + drawer). */
export const YUTA_AVATAR_SRC = "/images/yuta-avatar.jpg";

function YutaTypingDots() {
  return (
    <span className="yuta-typing" aria-label="Yuta is typing" role="status">
      <span className="yuta-typing__dot" />
      <span className="yuta-typing__dot" />
      <span className="yuta-typing__dot" />
    </span>
  );
}

function isProductMatch(m) {
  const source = String(m?.sourceType ?? m?.SourceType ?? "").toLowerCase();
  const kind = String(m?.kind ?? m?.Kind ?? "").toLowerCase();
  return source === "product" || Boolean(m?.productId) || kind === "product";
}

function normalizeMatches(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((m) => {
      if (!m || typeof m !== "object") return null;
      const recordId = m.recordId ?? m.productId ?? m.userId ?? m.id;
      if (!recordId) return null;
      const product = isProductMatch(m);
      return {
        ...m,
        sourceType: product ? "Product" : m.sourceType ?? m.SourceType ?? null,
        productId: product ? String(m.productId ?? recordId) : null,
        userId: product ? null : String(m.userId ?? recordId),
        recordId: String(m.recordId ?? recordId),
        displayName: m.displayName ?? m.title ?? m.name,
        niche: m.niche,
        bio: m.bio ?? m.summary,
        profileImageUrl: m.profileImageUrl,
        startingPrice: m.startingPrice,
        currency: m.currency,
        packagesSummary: m.packagesSummary,
        role: product ? "Product" : m.role,
      };
    })
    .filter(Boolean);
}

/**
 * Floating slide-over Yuta assistant — replies from /api/ai/yuta + match cards.
 */
export default function YutaChatDrawer({
  role,
  isSuperAdmin = false,
  open: openProp,
  onOpenChange,
  hideFab = false,
  navigateToView: navigateToViewProp,
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = openProp !== undefined;
  const open = controlled ? Boolean(openProp) : internalOpen;
  const setOpen = (next) => {
    if (!controlled) setInternalOpen(next);
    onOpenChange?.(next);
  };
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  const focusComposer = () => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
  };

  const navCtx = useDashboardNavigationContext();
  const navigateToView = navigateToViewProp || navCtx?.navigateToView;

  const roleMeta = useMemo(() => {
    const normalized = normalizeRole(role);
    const admin = isAdminRole(role, isSuperAdmin);
    const roleLabel = admin
      ? "Admin"
      : normalized === ROLES.ENTREPRENEUR || normalized === ROLES.USER
        ? "Entrepreneur"
        : normalized.charAt(0).toUpperCase() + normalized.slice(1);
    return { admin, roleLabel, normalized };
  }, [role, isSuperAdmin]);

  useEffect(() => {
    if (!open) return;
    setMessages((prev) => {
      if (prev.length) return prev;
      return [
        {
          id: "welcome",
          role: "assistant",
          type: "assistant",
          body: `Hi — I'm Yuta. How can I help?`,
        },
      ];
    });
  }, [open, roleMeta.roleLabel]);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, open, busy]);

  useEffect(() => {
    if (!open) return undefined;

    const id = window.requestAnimationFrame(() => focusComposer());

    const onKeyDown = (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) {
        return;
      }
      if (event.key.length !== 1) return;
      const target = event.target;
      if (target === inputRef.current) return;
      if (
        target instanceof Element &&
        target.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return;
      }
      event.preventDefault();
      setInput((prev) => (prev + event.key).slice(0, 1000));
      focusComposer();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const openMatch = (id, match) => {
    if (isProductMatch(match) || match?.sourceType === "Product") {
      const productId = match?.productId ?? match?.recordId ?? id;
      if (!productId) return;
      navigateToView?.(VIEW_KEYS.PRODUCTS_DETAIL, { productId: String(productId) });
      setOpen(false);
      return;
    }
    const userId = match?.userId ?? id;
    if (!userId) return;
    navigateToView?.(VIEW_KEYS.PUBLIC_PROFILE, { userId: String(userId) });
    setOpen(false);
  };

  const send = async (e) => {
    e?.preventDefault?.();
    const text = input.trim();
    if (!text || busy) {
      focusComposer();
      return;
    }

    const userMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      type: "user",
      body: text,
    };

    // Instant local safety refuse — no API, no typing dots.
    if (isUnsafeYutaMessage(text)) {
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `sw-${Date.now()}`,
          role: "assistant",
          type: "warning",
          body: YUTA_SAFETY_MESSAGE,
          blocked: true,
        },
      ]);
      setInput("");
      focusComposer();
      return;
    }

    // Exclude refused pairs / policy boilerplate so prior rejects stay request-scoped.
    const history = buildYutaApiHistory(messages);

    const thinkingId = `t-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: thinkingId,
        role: "assistant",
        type: "assistant",
        body: "",
        pending: true,
      },
    ]);
    setInput("");
    setBusy(true);
    focusComposer();

    try {
      const data = await sendYutaMessage({ message: text, history });
      const replyBody = String(data.reply || (data.blocked ? "Blocked." : "No reply."));
      const matches = normalizeMatches(data.matches);
      const extras = [];

      if (data.blocked && data.warning && data.warning !== data.reply) {
        extras.push({
          id: `sw-${Date.now()}`,
          role: "assistant",
          type: "warning",
          body: String(data.warning),
          blocked: true,
        });
      }

      setMessages((prev) => {
        const withoutPending = prev.filter((m) => m.id !== thinkingId);
        return [
          ...withoutPending,
          ...extras,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            type: data.blocked ? "warning" : "assistant",
            body: replyBody,
            blocked: Boolean(data.blocked),
            degraded: Boolean(data.degraded),
            matches: data.blocked ? [] : matches,
          },
        ];
      });
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === thinkingId
            ? {
                id: `a-${Date.now()}`,
                role: "assistant",
                type: "assistant",
                body: getApiErrorMessage(err, "Something went wrong looking that up. Try again."),
              }
            : m
        )
      );
    } finally {
      setBusy(false);
      window.requestAnimationFrame(() => focusComposer());
    }
  };

  return (
    <>
      {!hideFab && !controlled ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-[70] inline-flex h-14 items-center gap-2 rounded-full bg-slate-900 px-5 text-sm font-semibold text-white shadow-lg shadow-slate-900/25 transition hover:bg-slate-800"
          aria-label="Open Yuta assistant"
        >
          <img
            src={YUTA_AVATAR_SRC}
            alt=""
            className="h-8 w-8 rounded-full object-cover ring-2 ring-white/30"
          />
          Yuta
        </button>
      ) : null}

      {open && (
        <div className="fixed inset-0 z-[75] flex justify-end">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/35"
            aria-label="Close Yuta"
            onClick={() => setOpen(false)}
          />
          <aside
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl animate-in slide-in-from-right"
            role="dialog"
            aria-label="Yuta AI assistant"
          >
            <header
              className={`flex items-center justify-between gap-3 border-b px-4 py-3 ${
                roleMeta.admin
                  ? "border-slate-800 bg-slate-900 text-white"
                  : "border-slate-200 bg-gradient-to-r from-sky-50 to-white text-slate-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <img
                  src={YUTA_AVATAR_SRC}
                  alt=""
                  className={`h-10 w-10 rounded-full object-cover ${
                    roleMeta.admin ? "ring-2 ring-white/25" : "ring-2 ring-sky-200"
                  }`}
                />
                <div>
                  <p className="text-sm font-semibold">Yuta</p>
                  <p
                    className={`text-[11px] ${
                      roleMeta.admin ? "text-slate-300" : "text-slate-500"
                    }`}
                  >
                    {roleMeta.roleLabel} assistant
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={`rounded-lg p-1.5 ${
                  roleMeta.admin
                    ? "text-slate-300 hover:bg-white/10"
                    : "text-slate-500 hover:bg-slate-100"
                }`}
                aria-label="Close"
              >
                <AppIcon name="x" size="sm" />
              </button>
            </header>

            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {messages.map((msg) => {
                if (msg.type === "warning") {
                  return (
                    <div
                      key={msg.id}
                      className="rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-sm font-medium text-amber-950"
                      role="alert"
                    >
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-700">
                        <AppIcon name="alert-triangle" size="sm" />
                        Security guardrail
                      </div>
                      {msg.body}
                    </div>
                  );
                }
                const mine = msg.role === "user";
                const cards = !mine && Array.isArray(msg.matches) ? msg.matches : [];
                return (
                  <div key={msg.id} className="space-y-2">
                    <div
                      className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}
                    >
                      {!mine ? (
                        <img
                          src={YUTA_AVATAR_SRC}
                          alt=""
                          className="mb-0.5 h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
                        />
                      ) : null}
                      <div
                        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          mine
                            ? "bg-[#0a66c2] text-white"
                            : roleMeta.admin
                              ? "bg-slate-100 text-slate-800"
                              : "bg-sky-50 text-slate-800"
                        }`}
                      >
                        {msg.pending ? (
                          <YutaTypingDots />
                        ) : (
                          <>
                            {msg.body}
                            {msg.degraded ? (
                              <p className="mt-1 text-[11px] opacity-70">
                                AI phrasing unavailable — showing matched records directly.
                              </p>
                            ) : null}
                          </>
                        )}
                      </div>
                    </div>
                    {cards.length > 0 ? (
                      <div className="ml-10 space-y-2">
                        {cards.map((match) => (
                          <YutaMatchCard
                            key={match.productId || match.userId || match.recordId}
                            match={match}
                            onOpen={openMatch}
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <form onSubmit={send} className="border-t border-slate-200 p-3">
              <div className="flex gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={1000}
                  autoFocus
                  aria-label="Message"
                  placeholder="Ask about mentors, pricing, budget…"
                  className="min-w-0 flex-1 rounded-full border border-slate-300 px-4 py-2.5 text-sm focus:border-[#0a66c2] focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || busy}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40"
                  aria-label="Send"
                >
                  <AppIcon name="send" size="sm" />
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
