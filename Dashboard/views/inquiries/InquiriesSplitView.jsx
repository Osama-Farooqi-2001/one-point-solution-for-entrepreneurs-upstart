import React, { useEffect, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import AppIcon from "../../../src/components/ui/AppIcon";
import { VIEW_KEYS } from "../../constants/views";
import { isAdminRole, normalizeRole, ROLES } from "../../constants/roles";
import {
  fetchInquiryDetail,
  fetchInquiryInbox,
  fetchMyInquiries,
  replyToInquiry,
} from "../../../src/api/inquiriesApi";

function StatusPill({ status }) {
  const tone =
    status === "Replied"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : status === "Closed"
        ? "border-slate-200 bg-slate-100 text-slate-600"
        : "border-amber-200 bg-amber-50 text-amber-700";
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tone}`}>
      {status || "Open"}
    </span>
  );
}

function inquiryCopy(mode, role, isSuperAdmin) {
  const normalized = normalizeRole(role);
  const isInbox = mode === "inbox";

  if (isAdminRole(role, isSuperAdmin) || normalized === ROLES.ADMIN) {
    return {
      title: "Support inquiries",
      subtitle: "Contact Us messages sent to Upstart support",
      emptyTitle: "No support inquiries yet",
      empty: "New Contact Us messages will appear here for you to reply.",
      startLabel: null,
      startView: null,
    };
  }

  if (normalized === ROLES.VENDOR) {
    return {
      title: isInbox ? "Inquiry Inbox" : "Inquiries",
      subtitle: "One-on-one bulk stock and pricing talks with entrepreneurs",
      emptyTitle: "No entrepreneur inquiries yet",
      empty: "When an entrepreneur sends a bulk or pricing inquiry, it will show up here.",
      startLabel: null,
      startView: null,
    };
  }

  if (normalized === ROLES.MARKETING || normalized === ROLES.COURIER) {
    return {
      title: "Quote Inbox",
      subtitle: "Pricing quote requests from entrepreneurs",
      emptyTitle: "No quote requests yet",
      empty: "Entrepreneur pricing requests will land in this inbox.",
      startLabel: null,
      startView: null,
    };
  }

  if (normalized === ROLES.MENTOR) {
    return {
      title: "Inquiry Inbox",
      subtitle: "Questions and pricing talks from entrepreneurs",
      emptyTitle: "No entrepreneur inquiries yet",
      empty: "When a founder sends you a question, you can read and reply from this inbox.",
      startLabel: null,
      startView: null,
    };
  }

  return {
    title: "Bulk inquiries",
    subtitle: "Negotiate bulk stock and pricing directly with a vendor",
    emptyTitle: "No inquiries yet",
    empty: "Open a vendor profile and send a direct inquiry to start a thread.",
    startLabel: "Find a vendor",
    startView: VIEW_KEYS.FIND_VENDORS,
  };
}

function formatWhen(value) {
  if (!value) return "";
  try {
    return new Date(value).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function EmptyState({ icon = "inbox", title, text, actionLabel, onAction }) {
  return (
    <div className="flex h-full min-h-[280px] flex-col items-center justify-center px-6 py-12 text-center">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f1fb] text-[#0a66c2]">
        <AppIcon name={icon} size="lg" />
      </span>
      <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">{text}</p>
      {actionLabel ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex h-10 items-center rounded-xl bg-[#0a66c2] px-4 text-sm font-semibold text-white hover:bg-[#004182]"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export default function InquiriesSplitView({
  mode = "mine",
  navigateToView,
  currentUserRole,
}) {
  const isInbox = mode === "inbox";
  const copy = inquiryCopy(mode, currentUserRole);
  const [items, setItems] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState(false);

  async function loadList() {
    setLoading(true);
    setError("");
    try {
      const rows = isInbox ? await fetchInquiryInbox() : await fetchMyInquiries();
      setItems(rows);
      setSelectedId((current) => {
        if (current && rows.some((row) => row.inquiryId === current)) return current;
        return rows[0]?.inquiryId ?? null;
      });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load inquiries.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    setDetailLoading(true);
    fetchInquiryDetail(selectedId)
      .then(setDetail)
      .catch(() => setDetail(null))
      .finally(() => setDetailLoading(false));
  }, [selectedId]);

  async function handleReply(e) {
    e.preventDefault();
    if (!selectedId || !reply.trim()) {
      return;
    }
    setSending(true);
    setError("");
    try {
      const updated = await replyToInquiry(selectedId, reply.trim());
      setDetail(updated);
      setReply("");
      await loadList();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Reply failed.");
    } finally {
      setSending(false);
    }
  }

  const openCount = items.filter((item) => item.status !== "Closed").length;

  return (
    <div className="mx-auto w-full max-w-7xl">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <PageHeader title={copy.title} icon="mail" subtitle={copy.subtitle} />
        {copy.startLabel ? (
          <button
            type="button"
            onClick={() => navigateToView?.(copy.startView)}
            className="inline-flex h-10 items-center rounded-xl bg-[#0a66c2] px-4 text-sm font-semibold text-white hover:bg-[#004182]"
          >
            {copy.startLabel}
          </button>
        ) : null}
      </div>

      {error ? (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Total</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{items.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Open</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0a66c2]">{openCount}</p>
        </div>
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Replied</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {items.filter((item) => item.status === "Replied").length}
          </p>
        </div>
      </div>

      <div className="flex min-h-[520px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <aside
          className={`w-full flex-col border-slate-200 md:flex md:w-[320px] md:border-r ${
            mobileShowThread ? "hidden" : "flex"
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              {isInbox ? "Inbox" : "Sent"}
            </p>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              {items.length}
            </span>
          </div>

          {loading ? (
            <div className="p-6 text-sm text-slate-500">Loading inquiries…</div>
          ) : items.length === 0 ? (
            <EmptyState
              title={copy.emptyTitle}
              text={copy.empty}
              actionLabel={copy.startLabel}
              onAction={() => navigateToView?.(copy.startView)}
            />
          ) : (
            <ul className="min-h-0 flex-1 overflow-y-auto">
              {items.map((item) => (
                <li key={item.inquiryId}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(item.inquiryId);
                      setMobileShowThread(true);
                    }}
                    className={`w-full border-b border-slate-100 px-4 py-3.5 text-left transition ${
                      selectedId === item.inquiryId ? "bg-[#e8f1fb]" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {item.subject}
                      </span>
                      <StatusPill status={item.status} />
                    </div>
                    <p className="truncate text-xs text-slate-500">
                      {isInbox ? item.fromName : item.toName || "Support"} · {item.category}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
                      {item.preview || "No preview"}
                    </p>
                    <p className="mt-1.5 text-[11px] text-slate-400">{formatWhen(item.createdAt)}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section
          className={`min-w-0 flex-1 flex-col md:flex ${
            mobileShowThread ? "flex" : "hidden"
          }`}
        >
          <button
            type="button"
            onClick={() => setMobileShowThread(false)}
            className="border-b border-slate-100 px-4 py-3 text-left text-sm font-semibold text-[#0a66c2] md:hidden"
          >
            Back to inbox
          </button>
          {!selectedId ? (
            <EmptyState
              icon="mail"
              title={items.length === 0 ? "Nothing to open yet" : "Select an inquiry"}
              text={
                items.length === 0
                  ? "New threads will open here so you can read the full message and reply."
                  : "Choose a thread from the list to read the conversation."
              }
            />
          ) : detailLoading ? (
            <div className="p-6 text-sm text-slate-500">Loading thread…</div>
          ) : !detail ? (
            <EmptyState icon="mail" title="Inquiry not found" text="This thread could not be loaded." />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div className="min-w-0">
                  <h3 className="truncate text-lg font-semibold text-slate-900">{detail.subject}</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {detail.fromName}
                    {detail.fromEmail ? ` · ${detail.fromEmail}` : ""} → {detail.toName || "Support"}
                  </p>
                </div>
                <StatusPill status={detail.status} />
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
                <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">{detail.fromName}</span>
                    <span>{formatWhen(detail.createdAt)}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                    {detail.message}
                  </p>
                </div>
                {(detail.replies || []).map((r) => (
                  <div
                    key={r.replyId}
                    className="rounded-2xl border border-[#d6e6f7] bg-[#e8f1fb]/70 px-4 py-3"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#0a66c2]">{r.fromName}</span>
                      <span>{formatWhen(r.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                      {r.message}
                    </p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleReply} className="border-t border-slate-100 px-5 py-4">
                <textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  rows={3}
                  required
                  minLength={5}
                  placeholder="Write a reply to continue the conversation…"
                  className="w-full resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#0a66c2] focus:ring-2 focus:ring-[#0a66c2]/20"
                />
                <div className="mt-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={sending}
                    className="rounded-xl bg-[#0a66c2] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004182] disabled:opacity-60"
                  >
                    {sending ? "Sending…" : "Send reply"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
