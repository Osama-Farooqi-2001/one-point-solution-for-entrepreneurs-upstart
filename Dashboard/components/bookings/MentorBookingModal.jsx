import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { createBooking, fetchMentorAvailability } from "../../../src/api/bookingsApi";
import {
  fetchMentorPackages,
  fetchPublicProfileSafe,
} from "../../../src/api/profilesApi";
import { startStripeCheckout } from "../../../src/api/ordersApi";
import { getApiErrorMessage } from "../../../src/api/authApi";
import { getTransactionVerificationMessage } from "../../../src/utils/verificationGuard";
import AppIcon from "../../../src/components/ui/AppIcon";
import { VIEW_KEYS } from "../../constants/views";
import { PLATFORM_FEE_AMOUNT } from "../../../src/api/cartApi";

const STEPS = [
  { key: "date", label: "Date" },
  { key: "time", label: "Time" },
  { key: "package", label: "Package" },
  { key: "payment", label: "Payment" },
  { key: "summary", label: "Confirm" },
];

/** Follow-up sessions against a paid multi-session package (no new payment). */
const CREDIT_STEPS = [
  { key: "date", label: "Date" },
  { key: "time", label: "Time" },
  { key: "summary", label: "Confirm" },
];

const PAYMENT_OPTIONS = [
  {
    value: "ibft",
    label: "Bank Transfer",
    icon: "upload",
    hint: "Pay by IBFT, upload proof, wait for mentor/admin approval.",
  },
  {
    value: "stripe",
    label: "Card (Debit / Credit)",
    icon: "credit-card",
    hint: "Pay online by card. Session confirms after successful payment.",
  },
];

const GREEN = "#22c55e";
const GREEN_DARK = "#16a34a";

function formatTimeLabel(time24) {
  if (!time24) return "";
  const [hRaw, mRaw = "00"] = String(time24).split(":");
  let h = Number(hRaw);
  if (Number.isNaN(h)) return String(time24);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  return `${String(hour12).padStart(2, "0")}:${String(mRaw).padStart(2, "0")} ${suffix}`;
}

function formatMoney(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return "PKR 0";
  return `PKR ${n.toLocaleString("en-PK")}`;
}

/** Tomorrow in Pakistan time. Today is never a bookable session day. */
function pktTomorrowYmd() {
  const pkt = new Date(Date.now() + 5 * 60 * 60 * 1000);
  pkt.setUTCDate(pkt.getUTCDate() + 1);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pkt.getUTCFullYear()}-${pad(pkt.getUTCMonth() + 1)}-${pad(pkt.getUTCDate())}`;
}

function ProgressBar({ stepIndex, steps = STEPS }) {
  return (
    <div className="mt-4">
      <div className="flex gap-1.5">
        {steps.map((step, i) => (
          <div
            key={step.key}
            className="h-1.5 flex-1 rounded-full transition-colors"
            style={{ backgroundColor: i <= stepIndex ? GREEN : "#e2e8f0" }}
          />
        ))}
      </div>
      <p className="mt-2 text-xs font-medium text-slate-500">
        Step {stepIndex + 1}: {steps[stepIndex]?.label}
      </p>
    </div>
  );
}

export default function MentorBookingModal({
  mentor,
  onClose,
  onSuccess,
  navigateToView,
  packageCredit = null,
}) {
  const isCreditBooking = Boolean(
    packageCredit?.packageOrderId && Number(packageCredit.packageOrderId) > 0
  );
  const flowSteps = isCreditBooking ? CREDIT_STEPS : STEPS;

  const mentorUserId = String(
    mentor?.userId ??
      mentor?.id ??
      mentor?.UserId ??
      packageCredit?.mentorUserId ??
      ""
  ).trim();
  const mentorName =
    mentor?.displayName ??
    mentor?.fullName ??
    mentor?.username ??
    mentor?.userName ??
    packageCredit?.mentorName ??
    "Mentor";

  const [packages, setPackages] = useState([]);
  const [packagesLoading, setPackagesLoading] = useState(!isCreditBooking);
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("ibft"); // sessions: IBFT | Card only
  const [step, setStep] = useState(0);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [notes, setNotes] = useState("");
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [resultBooking, setResultBooking] = useState(null);

  const selectedPackage =
    packages.find((p) => String(p.id) === String(selectedPackageId)) ?? null;
  const packageName =
    (isCreditBooking
      ? packageCredit?.packageTitle
      : selectedPackage?.title) ?? "Mentorship package";
  const packagePrice = isCreditBooking
    ? Number(packageCredit?.amount ?? 0) || 0
    : Number(selectedPackage?.price ?? 0) || 0;
  const packageSessions = isCreditBooking
    ? Number(packageCredit?.totalSessions ?? 0) || 0
    : Number(selectedPackage?.sessions ?? 0) || 0;
  const remainingSessions = Number(packageCredit?.remainingSessions ?? 0) || 0;
  const minDate = useMemo(() => pktTomorrowYmd(), []);
  const selectedPayment =
    PAYMENT_OPTIONS.find((p) => p.value === paymentMethod) ?? PAYMENT_OPTIONS[0];

  useEffect(() => {
    if (isCreditBooking) {
      setPackages([]);
      setPackagesLoading(false);
      return undefined;
    }
    if (!mentorUserId) {
      setPackages([]);
      setPackagesLoading(false);
      return undefined;
    }
    let cancelled = false;
    setPackagesLoading(true);

    const seedFromMentor = () => {
      const raw =
        mentor?.packages ||
        mentor?.services ||
        mentor?.listings ||
        [];
      return (Array.isArray(raw) ? raw : [])
        .map((p) => ({
          id: p.id ?? p.Id,
          title: p.title ?? p.Title ?? "Package",
          description: p.description ?? p.Description ?? "",
          price: Number(p.price ?? p.Price ?? p.basePrice ?? p.BasePrice ?? 0) || 0,
          priceUnit: p.priceUnit ?? p.PriceUnit ?? "package",
          sessions: Number(p.sessions ?? p.Sessions ?? 0) || 0,
        }))
        .filter((p) => p.price > 0);
    };

    (async () => {
      let next = [];
      try {
        next = await fetchMentorPackages(mentorUserId);
      } catch {
        next = [];
      }
      if (!next.length && mentor?.username) {
        try {
          next = await fetchMentorPackages(mentor.username);
        } catch {
          /* ignore */
        }
      }
      if (!next.length) {
        try {
          const profile = await fetchPublicProfileSafe(mentorUserId);
          next = Array.isArray(profile?.packages) ? profile.packages : [];
        } catch {
          /* ignore */
        }
      }
      if (!next.length) next = seedFromMentor();

      if (cancelled) return;
      setPackages(next);
      setSelectedPackageId((prev) => {
        if (prev && next.some((p) => String(p.id) === String(prev))) return prev;
        return next[0]?.id != null ? String(next[0].id) : "";
      });
      setPackagesLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [
    isCreditBooking,
    mentorUserId,
    mentor?.username,
    mentor?.packages,
    mentor?.services,
  ]);

  useEffect(() => {
    if (!mentorUserId || !date) {
      setSlots([]);
      setTime("");
      return undefined;
    }
    let cancelled = false;
    setSlotsLoading(true);
    setError("");
    fetchMentorAvailability(mentorUserId, date)
      .then((available) => {
        if (cancelled) return;
        const bookable = available.filter(
          (s) => s.available && s.time && (!s.date || s.date === date)
        );
        setSlots(bookable);
        setTime((prev) =>
          bookable.some((s) => s.time === prev) ? prev : bookable[0]?.time ?? ""
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setSlots([]);
        setTime("");
        const verificationMessage = getTransactionVerificationMessage(err);
        setError(
          verificationMessage ||
            getApiErrorMessage(err, "Unable to load availability.")
        );
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mentorUserId, date]);

  useEffect(() => {
    if (!mentor) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape" && !loading) onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mentor, loading, onClose]);

  if ((!mentor && !isCreditBooking) || typeof document === "undefined") return null;

  const goNext = () => {
    setError("");
    const currentKey = flowSteps[step]?.key;
    if (currentKey === "date" && !date) {
      setError("Please select a date.");
      return;
    }
    if (currentKey === "time" && !time) {
      setError("Please select a time slot.");
      return;
    }
    if (currentKey === "package") {
      if (!packages.length) {
        setError("This mentor has no published packages yet.");
        return;
      }
      if (!selectedPackageId) {
        setError("Please select a service package.");
        return;
      }
    }
    if (currentKey === "payment" && !paymentMethod) {
      setError("Please select a payment method.");
      return;
    }
    setStep((s) => Math.min(s + 1, flowSteps.length - 1));
  };

  const goBack = () => {
    setError("");
    setStep((s) => Math.max(s - 1, 0));
  };

  const handleConfirmBooking = async () => {
    setError("");
    if (!date || !time) {
      setError("Please select a date and time slot.");
      setStep(!date ? 0 : 1);
      return;
    }
    if (!isCreditBooking && !selectedPackageId) {
      setError("Please select a service package.");
      setStep(2);
      return;
    }
    const selectedSlot = slots.find((s) => s.time === time);
    setLoading(true);
    try {
      const result = await createBooking({
        mentorId: mentorUserId,
        date,
        time,
        startUtc: selectedSlot?.startUtc,
        scheduledAt: selectedSlot?.startUtc || undefined,
        notes: notes?.trim() || "",
        packageId: isCreditBooking ? undefined : selectedPackageId,
        packageOrderId: isCreditBooking
          ? packageCredit.packageOrderId
          : undefined,
        paymentMethod: isCreditBooking ? undefined : paymentMethod,
      });

      const booking = result?.booking ?? result;
      const order = result?.order;
      const orderId =
        order?.orderId ?? order?.OrderId ?? order?.id ?? booking?.orderId;
      setResultBooking(booking);
      setSuccess(true);

      if (isCreditBooking) {
        onSuccess?.(
          `Session ${booking?.sessionNumber || ""} of ${
            booking?.totalSessions || packageSessions || ""
          } booked from your paid package.`.replace(/\s+/g, " ").trim(),
          { booking, order }
        );
        return;
      }

      if (paymentMethod === "stripe" && orderId != null) {
        try {
          const session = await startStripeCheckout(orderId);
          if (session?.url) {
            onSuccess?.("Redirecting to secure card payment…", { booking, order });
            window.location.assign(session.url);
            return;
          }
        } catch (stripeErr) {
          onSuccess?.(
            stripeErr?.message ||
              "Session reserved. Open the order to complete card payment.",
            { booking, order }
          );
        }
      }

      if (paymentMethod === "ibft" && orderId != null) {
        onSuccess?.(
          "Session reserved. Upload your bank transfer proof to confirm.",
          { booking, order }
        );
        onClose?.();
        navigateToView?.(VIEW_KEYS.ORDER_DETAILS, { orderId });
        return;
      }

      onSuccess?.("Session reserved. Complete payment to confirm.", {
        booking,
        order,
      });
    } catch (err) {
      const verificationMessage = getTransactionVerificationMessage(err);
      if (verificationMessage) setError(verificationMessage);
      else setError(getApiErrorMessage(err, "Unable to book session."));
    } finally {
      setLoading(false);
    }
  };

  const currentStepKey = flowSteps[step]?.key;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        paddingTop: "env(safe-area-inset-top, 0px)",
      }}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mentor-booking-title"
        className="max-h-[min(92dvh,92vh)] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-slate-100 px-4 pb-4 pt-5 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="mentor-booking-title"
                className="text-lg font-bold tracking-tight text-slate-900"
              >
                {isCreditBooking ? "Book next session" : "Book 1-to-1 Session"}
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                with <span className="font-semibold text-slate-700">{mentorName}</span>
              </p>
              {isCreditBooking ? (
                <p className="mt-1 text-xs font-medium text-emerald-700">
                  {remainingSessions} of {packageSessions || "?"} session
                  {packageSessions === 1 ? "" : "s"} left on {packageName}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
          {!success ? <ProgressBar stepIndex={step} steps={flowSteps} /> : null}
        </div>

        <div className="px-4 py-5 sm:px-5">
          {success ? (
            <div className="py-6 text-center">
              <div
                className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full text-2xl text-white"
                style={{ backgroundColor: GREEN }}
              >
                ✓
              </div>
              <p className="text-lg font-bold text-slate-900">
                {isCreditBooking ? "Session booked" : "Payment started"}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                {isCreditBooking
                  ? "This session used one credit from your paid package. No extra payment was charged."
                  : paymentMethod === "ibft"
                    ? "Complete bank transfer and wait for approval to confirm the session."
                    : "Complete card payment to confirm your session."}
              </p>
              {resultBooking?.localDate ? (
                <p className="mt-3 text-sm font-medium text-slate-700">
                  {resultBooking.localDate} · {resultBooking.localTime} PKT
                </p>
              ) : null}
              {isCreditBooking && resultBooking?.sessionNumber ? (
                <p className="mt-1 text-xs text-slate-500">
                  Session {resultBooking.sessionNumber} of{" "}
                  {resultBooking.totalSessions || packageSessions}
                </p>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                className="mt-6 w-full rounded-xl py-2.5 text-sm font-semibold text-white"
                style={{ backgroundColor: "#0a66c2" }}
              >
                Done
              </button>
            </div>
          ) : (
            <>
              {currentStepKey === "date" && (
                <div className="space-y-3">
                  <label className="block text-sm font-semibold text-slate-800">
                    Select date
                  </label>
                  <input
                    type="date"
                    value={date}
                    min={minDate}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDate(!next || next < minDate ? minDate : next);
                      setTime("");
                      setError("");
                    }}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <p className="text-xs text-slate-500">
                    Booking starts tomorrow. Today is not available. 6 slots per day · 45-minute sessions · times in PKT
                  </p>
                </div>
              )}

              {currentStepKey === "time" && (
                <div className="space-y-3">
                  {!date ? (
                    <p className="text-sm text-slate-500">Go back and pick a date first.</p>
                  ) : slotsLoading ? (
                    <p className="text-sm text-slate-500">Checking availability…</p>
                  ) : slots.length === 0 ? (
                    <p className="text-sm text-amber-600">
                      No slots available for this day. Try another date.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {slots.map((slot) => {
                        const selected = time === slot.time;
                        return (
                          <button
                            key={`${slot.date ?? date}-${slot.time}`}
                            type="button"
                            onClick={() => {
                              setTime(slot.time);
                              setError("");
                            }}
                            className={`rounded-xl border px-2 py-3 text-center text-xs font-semibold transition sm:text-sm ${
                              selected
                                ? "border-transparent text-white"
                                : "bg-white hover:bg-emerald-50"
                            }`}
                            style={
                              selected
                                ? { backgroundColor: GREEN, borderColor: GREEN }
                                : { borderColor: GREEN, color: GREEN_DARK }
                            }
                          >
                            {formatTimeLabel(slot.time)}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {isCreditBooking ? (
                    <div className="space-y-2 pt-2">
                      <label className="block text-sm font-semibold text-slate-800">
                        Session notes{" "}
                        <span className="font-normal text-slate-400">(optional)</span>
                      </label>
                      <textarea
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="What would you like to discuss?"
                        className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>
                  ) : null}
                </div>
              )}

              {currentStepKey === "package" && (
                <div className="space-y-4">
                  <label className="block text-sm font-semibold text-slate-800">
                    Choose a service package <span className="text-red-500">*</span>
                  </label>
                  {packagesLoading ? (
                    <p className="text-sm text-slate-500">Loading packages…</p>
                  ) : packages.length === 0 ? (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
                      This mentor has not published any packages yet. Ask them to add packages
                      under Package Plans.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {packages.map((pkg) => {
                        const id = pkg.id;
                        const active = String(id) === String(selectedPackageId);
                        return (
                          <button
                            key={String(id)}
                            type="button"
                            onClick={() => {
                              setSelectedPackageId(id);
                              setError("");
                            }}
                            className={`flex w-full items-start justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                              active
                                ? "border-emerald-500 bg-emerald-50"
                                : "border-slate-200 bg-white hover:bg-slate-50"
                            }`}
                          >
                            <span>
                              <span className="font-semibold text-slate-900">
                                {pkg.title || "Package"}
                              </span>
                              {pkg.sessions > 0 ? (
                                <span className="mt-0.5 block text-xs text-slate-500">
                                  {pkg.sessions} session{pkg.sessions === 1 ? "" : "s"}
                                </span>
                              ) : null}
                              {pkg.description ? (
                                <span className="mt-0.5 block text-xs text-slate-500 line-clamp-2">
                                  {pkg.description}
                                </span>
                              ) : null}
                            </span>
                            <span className="shrink-0 font-semibold text-[#0a66c2]">
                              {formatMoney(pkg.price)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-800">
                      Session notes{" "}
                      <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="What would you like to discuss?"
                      className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
              )}

              {currentStepKey === "payment" && (
                <div className="space-y-3">
                  <label className="block text-sm font-semibold text-slate-800">
                    Payment method <span className="text-red-500">*</span>
                  </label>
                  <div className="space-y-2">
                    {PAYMENT_OPTIONS.map((opt) => {
                      const active = opt.value === paymentMethod;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setPaymentMethod(opt.value);
                            setError("");
                          }}
                          className={`flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition ${
                            active
                              ? "border-[#0a66c2] bg-[#e8f1fb]"
                              : "border-slate-200 bg-white hover:bg-slate-50"
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              active
                                ? "bg-[#0a66c2] text-white"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            <AppIcon name={opt.icon} size="sm" />
                          </span>
                          <span>
                            <span
                              className={`block text-sm font-semibold ${
                                active ? "text-[#0a66c2]" : "text-slate-900"
                              }`}
                            >
                              {opt.label}
                            </span>
                            <span className="mt-0.5 block text-xs text-slate-500">
                              {opt.hint}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {currentStepKey === "summary" && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm">
                  <dl className="space-y-2.5">
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Mentor</dt>
                      <dd className="text-right font-semibold text-slate-900">
                        {mentorName}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Package</dt>
                      <dd className="max-w-[60%] text-right font-medium text-slate-800">
                        {packageName}
                      </dd>
                    </div>
                    {isCreditBooking ? (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">Credits left</dt>
                        <dd className="text-right font-medium text-emerald-700">
                          {remainingSessions} remaining
                        </dd>
                      </div>
                    ) : (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">Payment</dt>
                        <dd className="text-right font-medium text-slate-800">
                          {selectedPayment.label}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Date</dt>
                      <dd className="font-medium text-slate-800">{date}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Time</dt>
                      <dd className="font-medium text-slate-800">
                        {formatTimeLabel(time)} PKT
                      </dd>
                    </div>
                    {!isCreditBooking ? (
                      <>
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500">Package price</dt>
                          <dd className="font-medium text-slate-800">
                            {formatMoney(packagePrice)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500">Platform fee</dt>
                          <dd className="font-medium text-slate-800">
                            {formatMoney(PLATFORM_FEE_AMOUNT)}
                          </dd>
                        </div>
                      </>
                    ) : null}
                    <div className="flex justify-between gap-3 border-t border-slate-200 pt-2.5">
                      <dt className="font-semibold text-slate-700">
                        {isCreditBooking ? "Charge now" : "Total"}
                      </dt>
                      <dd className="font-bold text-[#0a66c2]">
                        {isCreditBooking
                          ? "PKR 0"
                          : formatMoney(
                              Number(packagePrice || 0) + Number(PLATFORM_FEE_AMOUNT || 0)
                            )}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-xs leading-relaxed text-slate-500">
                    {isCreditBooking
                      ? "This uses one remaining session from your already-paid package."
                      : packageSessions > 1
                        ? `You pay once for ${packageSessions} sessions (plus PKR ${PLATFORM_FEE_AMOUNT} platform fee). After payment, book the remaining slots later from Sessions Bookings.`
                        : `Includes PKR ${PLATFORM_FEE_AMOUNT} platform fee. Your slot is held as pending until payment is approved.`}
                  </p>
                </div>
              )}

              {error ? (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              <div className="mt-5 flex gap-2.5">
                {step > 0 ? (
                  <button
                    type="button"
                    onClick={goBack}
                    disabled={loading}
                    className="h-11 flex-1 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Back
                  </button>
                ) : null}

                {step < flowSteps.length - 1 ? (
                  <button
                    type="button"
                    onClick={goNext}
                    disabled={
                      loading ||
                      (currentStepKey === "date" && !date) ||
                      (currentStepKey === "time" && (!time || slotsLoading)) ||
                      (currentStepKey === "package" &&
                        (packagesLoading || !packages.length))
                    }
                    className="h-11 flex-1 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                    style={{ backgroundColor: GREEN }}
                  >
                    Continue
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleConfirmBooking}
                    disabled={
                      loading ||
                      (!isCreditBooking && !selectedPackageId) ||
                      (isCreditBooking && !packageCredit?.packageOrderId)
                    }
                    className="h-11 flex-1 rounded-xl bg-[#0a66c2] text-sm font-semibold text-white hover:bg-[#004182] disabled:opacity-50"
                  >
                    {loading
                      ? "Processing…"
                      : isCreditBooking
                        ? "Book with package credit"
                        : "Pay & reserve"}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
