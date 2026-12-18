import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  fetchMentorAvailability,
  rescheduleBooking,
} from "../../../src/api/bookingsApi";
import { getApiErrorMessage } from "../../../src/api/authApi";
import AppIcon from "../../../src/components/ui/AppIcon";

/** Tomorrow in Pakistan time. Today is never a bookable session day. */
function pktTomorrowYmd() {
  const pkt = new Date(Date.now() + 5 * 60 * 60 * 1000);
  pkt.setUTCDate(pkt.getUTCDate() + 1);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pkt.getUTCFullYear()}-${pad(pkt.getUTCMonth() + 1)}-${pad(pkt.getUTCDate())}`;
}

function notBeforeTomorrow(ymd) {
  const min = pktTomorrowYmd();
  if (!ymd || ymd < min) return min;
  return ymd;
}

function formatTimeLabel(time24) {
  if (!time24) return "";
  const [hRaw, mRaw = "00"] = String(time24).split(":");
  let h = Number(hRaw);
  if (Number.isNaN(h)) return String(time24);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  return `${String(hour12).padStart(2, "0")}:${String(mRaw).padStart(2, "0")} ${suffix}`;
}

/**
 * Mentor reschedule flow: pick a new available slot for an existing booking.
 * On success the API emails mentor, entrepreneur, and admins.
 */
export default function RescheduleSessionModal({
  open,
  booking,
  onClose,
  onRescheduled,
}) {
  const mentorUserId = booking?.mentorUserId;
  const [date, setDate] = useState(pktTomorrowYmd);
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedUtc, setSelectedUtc] = useState(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !booking) return;
    setDate(notBeforeTomorrow(booking.localDate || booking.date));
    setSelectedUtc(null);
    setReason("");
    setError("");
  }, [open, booking]);

  useEffect(() => {
    if (!open || !mentorUserId || !date) return undefined;
    let cancelled = false;
    setLoadingSlots(true);
    setSlots([]);
    setSelectedUtc(null);
    fetchMentorAvailability(mentorUserId, date)
      .then((rows) => {
        if (!cancelled) setSlots(rows.filter((s) => s.available !== false));
      })
      .catch((err) => {
        if (!cancelled) {
          setSlots([]);
          setError(getApiErrorMessage(err, "Unable to load available slots."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, mentorUserId, date]);

  const currentLabel = useMemo(() => {
    if (!booking) return "";
    const d = booking.localDate || booking.date || "";
    const t = booking.localTime || booking.time || "";
    return [d, t].filter(Boolean).join(" · ") + (t ? " PKT" : "");
  }, [booking]);

  if (!open || !booking) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedUtc) {
      setError("Please select a new time slot.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const updated = await rescheduleBooking(booking.id, {
        scheduledAt: selectedUtc,
        reason: reason.trim() || undefined,
      });
      onRescheduled?.(updated);
      onClose?.();
    } catch (err) {
      setError(
        err?.code === "SLOT_TAKEN"
          ? "That slot was just taken. Please pick another time."
          : getApiErrorMessage(err, "Unable to reschedule session.")
      );
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="Close"
        onClick={() => !saving && onClose?.()}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reschedule-title"
        className="relative z-[1] flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0a66c2]">
              Reschedule
            </p>
            <h2 id="reschedule-title" className="mt-1 text-lg font-bold text-slate-900">
              Move session
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Current: <span className="font-medium text-slate-700">{currentLabel || "—"}</span>
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => onClose?.()}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <AppIcon name="x" size="sm" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-4 overflow-y-auto px-5 py-4">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              New date
              <input
                type="date"
                min={pktTomorrowYmd()}
                value={date}
                onChange={(e) => setDate(notBeforeTomorrow(e.target.value))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-medium normal-case text-slate-900 focus:border-[#0a66c2] focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
              />
            </label>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Available slots (PKT)
              </p>
              {loadingSlots ? (
                <p className="mt-3 text-sm text-slate-500">Loading slots…</p>
              ) : slots.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No open slots on this day. Try another date.
                </p>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {slots.map((slot) => {
                    const value = slot.startUtc || null;
                    const active = selectedUtc && value && selectedUtc === value;
                    return (
                      <button
                        key={`${slot.label}-${value || slot.time}`}
                        type="button"
                        disabled={!value}
                        onClick={() => setSelectedUtc(value)}
                        className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                          active
                            ? "border-[#0a66c2] bg-[#e8f1fb] text-[#0a66c2]"
                            : "border-slate-200 bg-white text-slate-800 hover:border-slate-300"
                        }`}
                      >
                        {formatTimeLabel(slot.time) || slot.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Reason (optional)
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Conflict with another commitment"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-normal normal-case text-slate-900 focus:border-[#0a66c2] focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
              />
            </label>

            <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
              You, the entrepreneur, and platform admins will receive an email
              when this session is rescheduled.
            </p>

            {error ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            ) : null}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => onClose?.()}
              className="h-11 rounded-full border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !selectedUtc}
              className="h-11 rounded-full bg-[#0a66c2] px-5 text-sm font-semibold text-white hover:bg-[#004182] disabled:opacity-50"
            >
              {saving ? "Saving…" : "Confirm reschedule"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
