import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import ResponsiveGrid from "../../../src/components/ui/ResponsiveGrid";
import MentorBookingModal from "../../components/bookings/MentorBookingModal";
import {
  cancelBooking,
  fetchMyBookings,
  fetchMyPackageCredits,
} from "../../../src/api/bookingsApi";
import { fetchOrders, isPaidPaymentStatus } from "../../../src/api/ordersApi";
import { fetchMentorPackages } from "../../../src/api/profilesApi";
import { useBreakpoint } from "../../../src/hooks/useMediaQuery";
import { VIEW_KEYS } from "../../constants/views";
import { useToast } from "../../../src/components/ui/ToastProvider";

function statusLabel(status) {
  const s = String(status || "").toLowerCase();
  if (s === "pendingpayment" || s === "pending_payment") return "Awaiting payment";
  if (s === "confirmed" || s === "pending") return "Confirmed";
  if (s === "cancelled" || s === "canceled") return "Cancelled";
  if (s === "completed") return "Completed";
  return status || "Scheduled";
}

function statusClass(status) {
  const s = String(status || "").toLowerCase();
  if (s === "pendingpayment" || s === "pending_payment") {
    return "bg-amber-50 text-amber-800 ring-amber-200";
  }
  if (s === "cancelled" || s === "canceled") {
    return "bg-red-50 text-red-700 ring-red-200";
  }
  if (s === "completed") return "bg-slate-100 text-slate-700 ring-slate-200";
  return "bg-emerald-50 text-emerald-800 ring-emerald-200";
}

function sessionWhenLabel(booking) {
  const date = booking.localDate || booking.date || "";
  const time = booking.localTime || booking.time || "";
  if (!date && !time) return "Schedule TBD";
  if (!time) return date;
  return `${date} · ${time}${booking.localTime ? " PKT" : ""}`;
}

function peerName(booking) {
  return (
    booking.counterpartName ||
    booking.mentorName ||
    booking.counterpartUserName ||
    "Mentor session"
  );
}

function isCancelled(booking) {
  return /cancelled|canceled/i.test(String(booking?.status || ""));
}

function isCompletedLike(booking) {
  return /completed|expired|rejected/i.test(String(booking?.status || ""));
}

function parseSessionsTotal(text) {
  const raw = String(text || "");
  const match = raw.match(
    /(?:sessions?\s*[:=]?\s*\d+\s*(?:of|\/)\s*(\d+))|\((\d+)\s+sessions?\)|(\d+)\s+sessions?/i
  );
  if (!match) return 0;
  const n = Number(match[1] || match[2] || match[3] || 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function paymentUnlocked(order, booking) {
  if (isPaidPaymentStatus(order?.paymentStatus)) return true;
  const method = String(order?.paymentMethod || booking?.paymentMethod || "")
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
  if (["cod", "cashondelivery", "cash", "manualproof"].includes(method)) return true;
  const status = String(booking?.status || "").toLowerCase().replace(/[\s_-]+/g, "");
  return ["confirmed", "completed", "pending"].includes(status);
}

function isMentorshipOrder(order, bookings) {
  const type = String(order?.orderType || "").toLowerCase();
  const role = String(order?.providerRole || "").toLowerCase();
  if (type.includes("mentor") || role.includes("mentor")) return true;
  const oid = String(order?.id ?? "");
  return (bookings || []).some(
    (b) =>
      String(b.orderId ?? "") === oid ||
      String(b.packageOrderId ?? "") === oid
  );
}

function relatedBookingsForOrder(order, bookings) {
  const oid = String(order?.id ?? "");
  return (bookings || []).filter(
    (b) =>
      String(b.packageOrderId ?? "") === oid ||
      String(b.orderId ?? "") === oid
  );
}

function packageTitleOf(...values) {
  for (const value of values) {
    const title = String(value || "")
      .replace(/\s*\(\d+\s+sessions?\)\s*$/i, "")
      .trim();
    if (title) return title;
  }
  return "";
}

/** Basic packages are always a single session — no remaining-session booking. */
function isBasicSingleSessionPackage(...values) {
  const title = packageTitleOf(...values).toLowerCase();
  if (!title) return false;
  return (
    title === "basic" ||
    title.startsWith("basic ") ||
    title.endsWith(" basic") ||
    /\bbasic\b/.test(title)
  );
}

/** Align with mentor pricing rules: Basic=1, Standard=3–5, Premium≤8. */
function clampSessionsForPackage(title, sessions) {
  const n = Math.max(1, Number(sessions) || 1);
  const t = String(title || "").toLowerCase();
  if (isBasicSingleSessionPackage(t)) return 1;
  if (/\bstandard\b/.test(t)) return Math.min(5, Math.max(3, n));
  if (/\bpremium\b/.test(t)) return Math.min(8, n);
  return Math.min(8, n);
}

async function resolvePackageSessions(order, related, mentorUserId) {
  const title = packageTitleOf(
    order?.listingTitle,
    ...related.map((b) => b.packageTitle),
    ...related.map((b) => b.notes)
  );

  // Prefer mentor pricing package session count (rebooking allowance).
  if (mentorUserId) {
    try {
      const packages = await fetchMentorPackages(mentorUserId);
      const price = Number(order?.total || 0);
      const normalizedTitle = title.toLowerCase();

      const byTitle = packages.find(
        (p) => String(p.title || "").trim().toLowerCase() === normalizedTitle
      );
      if (byTitle) {
        return clampSessionsForPackage(
          byTitle.title || title,
          Number(byTitle.sessions) || 1
        );
      }

      const byPrice = packages
        .filter((p) => Number(p.price) === price)
        .sort((a, b) => Number(b.sessions) - Number(a.sessions))[0];
      if (byPrice) {
        return clampSessionsForPackage(
          byPrice.title || title,
          Number(byPrice.sessions) || 1
        );
      }
    } catch {
      /* ignore */
    }
  }

  if (isBasicSingleSessionPackage(title)) return 1;

  const fromBookings = Math.max(
    0,
    ...related.map((b) => Number(b.totalSessions) || 0)
  );
  if (fromBookings > 0) return clampSessionsForPackage(title, fromBookings);

  const fromText = Math.max(
    parseSessionsTotal(order?.listingTitle),
    parseSessionsTotal(order?.notes),
    ...related.map((b) => parseSessionsTotal(b.notes)),
    ...related.map((b) => parseSessionsTotal(b.packageTitle))
  );
  if (fromText > 0) return clampSessionsForPackage(title, fromText);

  return clampSessionsForPackage(title, 1);
}

/** Build remaining-session credits when the dedicated API is empty/unavailable. */
async function derivePackageCredits(bookings, orders) {
  const list = Array.isArray(orders) ? orders : [];
  const rows = [];

  for (const order of list) {
    if (!isMentorshipOrder(order, bookings)) continue;
    const related = relatedBookingsForOrder(order, bookings);
    if (!related.length) continue;

    const seed = related[0];
    if (!paymentUnlocked(order, seed)) continue;

    const packageTitle = packageTitleOf(
      seed.packageTitle,
      order.listingTitle,
      seed.notes
    );
    if (isBasicSingleSessionPackage(packageTitle)) continue;

    const mentorUserId =
      seed.mentorUserId ||
      seed.counterpartUserId ||
      order.vendorUserId ||
      order.providerUserId ||
      "";

    const totalSessions = await resolvePackageSessions(order, related, mentorUserId);
    if (totalSessions <= 1) continue;

    const usedSessions = related.filter((b) => !isCancelled(b)).length;
    const remainingSessions = Math.max(0, totalSessions - usedSessions);
    if (remainingSessions <= 0) continue;

    rows.push({
      packageOrderId: order.id,
      orderId: order.id,
      mentorUserId,
      mentorName: peerName(seed),
      mentorUserName: seed.counterpartUserName || seed.mentorName,
      packageId: seed.packageId || null,
      packageTitle:
        seed.packageTitle ||
        order.listingTitle ||
        "Mentorship package",
      totalSessions,
      usedSessions,
      remainingSessions,
      canBookNext: true,
      amount: order.total,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
    });
  }

  return rows;
}

/** One credit card per mentor+package — never show duplicate rows. */
function dedupePackageCredits(rows = []) {
  const byKey = new Map();
  for (const row of rows) {
    if (!row) continue;
    if (Number(row.totalSessions || 0) <= 1) continue;
    if (Number(row.remainingSessions || 0) <= 0) continue;
    if (isBasicSingleSessionPackage(row.packageTitle)) continue;

    const mentor = String(row.mentorUserId || "").trim().toLowerCase();
    const title = String(row.packageTitle || "package")
      .replace(/\s*\(\d+\s+sessions?\)\s*$/i, "")
      .trim()
      .toLowerCase();
    const key =
      mentor && title
        ? `${mentor}::${title}`
        : String(row.packageOrderId ?? row.orderId ?? "");
    if (!key) continue;

    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, row);
      continue;
    }

    const prevOrder = Number(prev.packageOrderId ?? prev.orderId ?? 0);
    const nextOrder = Number(row.packageOrderId ?? row.orderId ?? 0);
    const prevRemain = Number(prev.remainingSessions || 0);
    const nextRemain = Number(row.remainingSessions || 0);

    // Prefer the newest paid order; if tied, keep the higher remaining count.
    if (nextOrder > prevOrder || (nextOrder === prevOrder && nextRemain > prevRemain)) {
      byKey.set(key, row);
    }
  }
  return Array.from(byKey.values());
}

function UpcomingCard({
  booking,
  credit,
  cancellingId,
  onCancel,
  onOpenOrder,
  onBookNext,
  compact,
}) {
  const busy = cancellingId === booking.id;
  const isBasic = isBasicSingleSessionPackage(
    booking.packageTitle,
    credit?.packageTitle,
    booking.notes
  );
  const remaining = isBasic ? 0 : Number(credit?.remainingSessions || 0);
  const total = isBasic
    ? 1
    : Number(credit?.totalSessions || booking.totalSessions || 0);
  const sessionNo = Number(booking.sessionNumber || 0);

  return (
    <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-3 py-3 shadow-sm sm:px-4">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-slate-900">{peerName(booking)}</p>
          <p className="mt-0.5 break-words text-sm text-slate-600">
            {sessionWhenLabel(booking)}
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset ${statusClass(booking.status)}`}
        >
          {statusLabel(booking.status)}
        </span>
      </div>
      {total > 1 ? (
        <p className="mt-2 text-xs font-medium text-emerald-700">
          {sessionNo > 0 ? `Session ${sessionNo} of ${total}` : `${total}-session package`}
          {remaining > 0 ? ` · ${remaining} left to book` : ""}
          {booking.packageTitle || credit?.packageTitle
            ? ` · ${booking.packageTitle || credit.packageTitle}`
            : ""}
        </p>
      ) : null}
      {booking.amount != null && Number(booking.amount) > 0 ? (
        <p className="mt-2 text-xs text-slate-500">
          PKR {Number(booking.amount).toLocaleString("en-PK")}
          {booking.paymentMethod ? ` · ${booking.paymentMethod}` : ""}
        </p>
      ) : null}
      <div className={`mt-3 flex min-w-0 gap-2 ${compact ? "flex-col" : "flex-wrap"}`}>
        {remaining > 0 && credit ? (
          <button
            type="button"
            onClick={() => onBookNext?.(credit)}
            className={`inline-flex items-center justify-center rounded-full bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 ${compact ? "w-full" : ""}`}
          >
            Book next session
          </button>
        ) : null}
        {booking.meetingUrl ? (
          <a
            href={booking.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center justify-center rounded-full bg-[#0a66c2] px-3 py-2 text-xs font-semibold text-white hover:bg-[#004182] ${compact ? "w-full" : ""}`}
          >
            Join meeting
          </a>
        ) : null}
        {booking.orderId ? (
          <button
            type="button"
            onClick={() => onOpenOrder(booking.orderId)}
            className={`rounded-full border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 ${compact ? "w-full" : ""}`}
          >
            View order
          </button>
        ) : null}
        {booking.canCancel ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onCancel(booking)}
            className={`rounded-full border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 ${compact ? "w-full" : ""}`}
          >
            {busy ? "Cancelling…" : "Cancel"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function HistoryRow({ booking }) {
  const cancelled = isCancelled(booking);
  return (
    <div
      className={`min-w-0 rounded-xl border px-3 py-3 sm:px-4 ${
        cancelled
          ? "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-400 dark:text-slate-500 opacity-80"
          : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
      }`}
    >
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p
            className={`truncate font-medium ${cancelled ? "text-slate-500 dark:text-slate-400" : "text-slate-700 dark:text-slate-200"}`}
          >
            {peerName(booking)}
          </p>
          <p className="mt-0.5 break-words text-sm text-slate-500 dark:text-slate-400">
            {sessionWhenLabel(booking)}
          </p>
        </div>
        <span className="inline-flex shrink-0 rounded-full bg-slate-200 dark:bg-slate-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300 ring-1 ring-inset ring-slate-300 dark:ring-slate-600">
          {cancelled ? "Cancelled" : statusLabel(booking.status)}
        </span>
      </div>
      {booking.amount != null && Number(booking.amount) > 0 ? (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          PKR {Number(booking.amount).toLocaleString("en-PK")}
          {booking.paymentMethod ? ` · ${booking.paymentMethod}` : ""}
        </p>
      ) : null}
      {booking.notes ? (
        <p className="mt-2 line-clamp-2 break-words text-xs text-slate-500 dark:text-slate-400">
          {booking.notes}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Entrepreneur: active/upcoming sessions card + read-only history (cancelled last).
 */
export default function SessionsBookingsView({ navigateToView }) {
  const { showToast } = useToast();
  const { isMobile, isCoarsePointer } = useBreakpoint();
  const [bookings, setBookings] = useState([]);
  const [credits, setCredits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);
  const [activeCredit, setActiveCredit] = useState(null);

  const refresh = async () => {
    try {
      const [rows, orders] = await Promise.all([
        fetchMyBookings(),
        fetchOrders().catch(() => []),
      ]);
      const bookingRows = Array.isArray(rows) ? rows : [];
      setBookings(bookingRows);

      let creditRows = [];
      try {
        creditRows = await fetchMyPackageCredits();
      } catch {
        creditRows = [];
      }

      if (!Array.isArray(creditRows) || creditRows.length === 0) {
        creditRows = await derivePackageCredits(bookingRows, orders);
      }

      setCredits(dedupePackageCredits(creditRows));
      setLoadError("");
    } catch (err) {
      setBookings([]);
      setCredits([]);
      setLoadError(err?.message || "Unable to load sessions.");
    }
  };

  useEffect(() => {
    setLoading(true);
    refresh().finally(() => setLoading(false));
  }, []);

  const handleCancel = async (booking) => {
    if (!booking?.id || !booking.canCancel) return;
    const ok = window.confirm(
      "Cancel this mentoring session? The slot will be released."
    );
    if (!ok) return;
    setCancellingId(booking.id);
    try {
      await cancelBooking(booking.id, { reason: "Cancelled by user" });
      showToast("Session cancelled.");
      await refresh();
    } catch (err) {
      showToast(err?.message || "Unable to cancel session.", { tone: "error" });
    } finally {
      setCancellingId(null);
    }
  };

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const upcomingRows = [];
    const pastRows = [];
    (Array.isArray(bookings) ? bookings : []).forEach((b) => {
      if (!b) return;
      const when = b.scheduledAt ? new Date(b.scheduledAt).getTime() : 0;
      const whenOk = Number.isFinite(when) ? when : 0;
      if (!isCancelled(b) && !isCompletedLike(b) && whenOk >= now) {
        upcomingRows.push(b);
      } else {
        pastRows.push(b);
      }
    });
    upcomingRows.sort(
      (a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)
    );
    pastRows.sort((a, b) => {
      const aCancel = isCancelled(a) ? 1 : 0;
      const bCancel = isCancelled(b) ? 1 : 0;
      if (aCancel !== bCancel) return aCancel - bCancel;
      return new Date(b.scheduledAt) - new Date(a.scheduledAt);
    });
    return { upcoming: upcomingRows, past: pastRows };
  }, [bookings]);

  const creditByOrderId = useMemo(() => {
    const map = new Map();
    (credits || []).forEach((c) => {
      const key = String(c.packageOrderId ?? c.orderId ?? "");
      if (key) map.set(key, c);
    });
    return map;
  }, [credits]);

  const creditForBooking = (booking) => {
    if (
      isBasicSingleSessionPackage(
        booking.packageTitle,
        booking.notes,
        booking.listingTitle
      )
    ) {
      return null;
    }
    const keys = [
      booking.packageOrderId,
      booking.orderId,
    ]
      .map((v) => String(v ?? ""))
      .filter(Boolean);
    for (const key of keys) {
      const credit = creditByOrderId.get(key);
      if (credit && Number(credit.totalSessions) > 1) return credit;
    }
    return (credits || []).find(
      (c) =>
        !isBasicSingleSessionPackage(c.packageTitle) &&
        Number(c.totalSessions) > 1 &&
        Number(c.remainingSessions) > 0 &&
        String(c.mentorUserId || "") ===
          String(booking.mentorUserId || booking.counterpartUserId || "")
    );
  };

  const next = upcoming[0] || null;
  const compact = isMobile || isCoarsePointer;

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl">
      <PageHeader
        title="Sessions Bookings"
        icon="calendar"
        subtitle=""
      />

      {loading ? (
        <LoadingInline label="Loading sessions…" />
      ) : loadError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700 sm:px-4">
          {loadError}
        </div>
      ) : (
        <div className="space-y-6 sm:space-y-8">
          <section
            aria-label="Active and upcoming bookings"
            className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm"
          >
            <div className="flex flex-col gap-4 border-b border-slate-200 dark:border-slate-700 px-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  Active &amp; upcoming
                </p>
                <p className="mt-1 break-words text-xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                  {upcoming.length === 0
                    ? "No sessions scheduled"
                    : upcoming.length === 1
                      ? "1 upcoming session"
                      : `${upcoming.length} upcoming sessions`}
                </p>
                {next ? (
                  <p className="mt-1 break-words text-sm text-slate-600 dark:text-slate-300">
                    Next:{" "}
                    <span className="font-medium text-slate-800 dark:text-slate-100">{peerName(next)}</span>
                    {" · "}
                    {sessionWhenLabel(next)}
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Book a session from Mentor Hub when you are ready.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => navigateToView?.(VIEW_KEYS.MENTOR_HUB)}
                className={`inline-flex ${compact ? "min-h-11 w-full" : "h-10"} shrink-0 items-center justify-center rounded-full bg-[#0a66c2] px-4 text-sm font-semibold text-white hover:bg-[#004182] sm:w-auto`}
              >
                Book from Mentor Hub
              </button>
            </div>

            <div className="px-3 py-4 sm:px-5">
              {upcoming.length === 0 ? (
                <p className="text-sm text-slate-500">Nothing on the calendar yet.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {upcoming.map((booking) => (
                    <UpcomingCard
                      key={booking.id}
                      booking={booking}
                      credit={creditForBooking(booking)}
                      cancellingId={cancellingId}
                      onCancel={handleCancel}
                      onBookNext={setActiveCredit}
                      compact={compact}
                      onOpenOrder={(orderId) =>
                        navigateToView?.(VIEW_KEYS.ORDER_DETAILS, { orderId })
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          <section aria-label="Session history" className="min-w-0">
            <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  History
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Past sessions are read-only. Cancelled bookings appear last.
                </p>
              </div>
              <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
                {past.length} total
              </span>
            </div>
            {past.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No past sessions yet.
              </div>
            ) : (
              <ResponsiveGrid mobile={1} tablet={2} desktop={3} gapClassName="gap-2">
                {past.map((booking) => (
                  <HistoryRow key={booking.id} booking={booking} />
                ))}
              </ResponsiveGrid>
            )}
          </section>
        </div>
      )}

      {activeCredit ? (
        <MentorBookingModal
          mentor={{
            userId: activeCredit.mentorUserId,
            displayName: activeCredit.mentorName,
            username: activeCredit.mentorUserName,
          }}
          packageCredit={activeCredit}
          onClose={() => setActiveCredit(null)}
          onSuccess={(message) => {
            showToast(message || "Session booked from your package.");
            setActiveCredit(null);
            refresh();
          }}
          navigateToView={navigateToView}
        />
      ) : null}
    </div>
  );
}
