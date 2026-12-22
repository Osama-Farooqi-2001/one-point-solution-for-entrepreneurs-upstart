import React, { useEffect, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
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
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${tone}`}>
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
      empty: "No support inquiries yet.",
      startLabel: null,
      startView: null,
    };
  }

  if (normalized === ROLES.VENDOR) {
    return {
      title: isInbox ? "Inquiry Inbox" : "Inquiries",
      subtitle: "One-on-one bulk stock and pricing talks with entrepreneurs",
      empty: "No entrepreneur inquiries yet.",
      startLabel: null,
      startView: null,
    };
  }

  if (normalized === ROLES.MARKETING || normalized === ROLES.COURIER) {
    return {
      title: "Quote Inbox",
      subtitle: "Pricing quote requests from entrepreneurs",
      empty: "No quote requests yet.",
      startLabel: null,
      startView: null,
    };
  }

  if (normalized === ROLES.MENTOR) {
    return {
      title: "Inquiry Inbox",
      subtitle: "Questions and pricing talks from entrepreneurs",
      empty: "No entrepreneur inquiries yet.",
      startLabel: null,
      startView: null,
    };
  }

  return {
    title: "Bulk inquiries",
    subtitle: "Negotiate bulk stock and pricing directly with a vendor",
    empty: "No inquiries yet. Open a vendor profile and send a direct inquiry.",
    startLabel: "Find a vendor",
    startView: VIEW_KEYS.FIND_VENDORS,
  };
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

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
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
      <div className="grid min-h-[480px] gap-4 lg:grid-cols-[320px_1fr]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {loading ? (
            <div className="p-6 text-sm text-slate-500">Loading…</div>
          ) : items.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">{copy.empty}</div>
          ) : (
            <ul className="max-h-[70vh] divide-y divide-slate-100 overflow-y-auto">
              {items.map((item) => (
                <li key={item.inquiryId}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.inquiryId)}
                    className={`w-full px-4 py-3 text-left hover:bg-slate-50 ${
                      selectedId === item.inquiryId ? "bg-[#e8f1fb]" : ""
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
                    <p className="mt-1 text-xs text-slate-400">
                      {item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          {!selectedId ? (
            <div className="text-sm text-slate-500">Select an inquiry.</div>
          ) : detailLoading ? (
            <div className="text-sm text-slate-500">Loading thread…</div>
          ) : !detail ? (
            <div className="text-sm text-slate-500">Inquiry not found.</div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-xl font-bold text-slate-900">{detail.subject}</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {detail.fromName}
                    {detail.fromEmail ? ` · ${detail.fromEmail}` : ""} → {detail.toName || "Support"}
                  </p>
                </div>
                <StatusPill status={detail.status} />
              </div>
              <div className="whitespace-pre-wrap rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-700">
                {detail.message}
              </div>
              <div className="space-y-3">
                {(detail.replies || []).map((r) => (
                  <div
                    key={r.replyId}
                    className="rounded-xl border border-[#d6e6f7] bg-[#e8f1fb]/60 p-4"
                  >
                    <div className="mb-2 flex justify-between text-xs text-slate-500">
                      <span className="font-semibold text-[#0a66c2]">{r.fromName}</span>
                      <span>{r.createdAt ? new Date(r.createdAt).toLocaleString() : ""}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm text-slate-700">{r.message}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleReply} className="space-y-3 border-t border-slate-100 pt-2">
                <textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  rows={3}
                  required
                  minLength={5}
                  placeholder="Write a reply to continue the negotiation…"
                  className="w-full resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="rounded-xl bg-[#0a66c2] px-4 py-2 font-semibold text-white hover:bg-[#004182] disabled:opacity-60"
                >
                  {sending ? "Sending…" : "Send reply"}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
