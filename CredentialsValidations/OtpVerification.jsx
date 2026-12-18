import React, { useState, useRef, useEffect, useCallback } from "react";
import { Link, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { getApiErrorMessage, resendOtp, verifyOtp } from "../src/api/authApi";
import AuthPageShell from "../src/components/ui/AuthPageShell";
import AppIcon from "../src/components/ui/AppIcon";
import { useAuthExit } from "../src/hooks/useAuthExit";
import { authLinkState } from "../src/utils/authReturn";
import {
  ensureOtpExpiry,
  formatOtpCountdown,
  getOtpRemainingSeconds,
  OTP_RESEND_COOLDOWN_SECONDS,
} from "../src/utils/otpTimer";

const OTP_LENGTH = 6;

function EmailLine({ email }) {
  const at = email.indexOf("@");
  const local = at >= 0 ? email.slice(0, at + 1) : email;
  const domain = at >= 0 ? email.slice(at + 1) : "";

  return (
    <span
      className="mt-2 inline-flex max-w-full flex-wrap justify-center gap-x-0 font-semibold text-slate-800 text-[13px] sm:text-sm"
      title={email}
    >
      <span className="whitespace-nowrap">{local}</span>
      {domain ? <span className="whitespace-nowrap">{domain}</span> : null}
    </span>
  );
}

export default function OtpVerification() {
  const navigate = useNavigate();
  const location = useLocation();
  const exitAuth = useAuthExit();
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const [sessionId, setSessionId] = useState(searchParams.get("sessionId") ?? "");
  const purpose = searchParams.get("purpose") ?? "signup";
  const isResetFlow = purpose === "reset-password";
  const issuedAt = Number(location.state?.otpIssuedAt);
  const justIssued =
    Number.isFinite(issuedAt) && Date.now() - issuedAt < 2 * 60 * 1000;

  const [otp, setOtp] = useState(Array(OTP_LENGTH).fill(""));
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(OTP_RESEND_COOLDOWN_SECONDS);
  const [expiresAt, setExpiresAt] = useState(() =>
    email
      ? ensureOtpExpiry(email, purpose, searchParams.get("sessionId") ?? "", {
          forceReset: justIssued,
        })
      : null
  );
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    getOtpRemainingSeconds(expiresAt)
  );

  const inputRefs = useRef([]);
  const expiryTimerRef = useRef(null);

  // Resume / start 10-minute window when email/session is available (no reset on remount).
  useEffect(() => {
    if (!email) return;
    const nextExpiry = ensureOtpExpiry(email, purpose, sessionId, {
      forceReset: justIssued,
    });
    setExpiresAt(nextExpiry);
    setRemainingSeconds(getOtpRemainingSeconds(nextExpiry));
  }, [email, purpose, sessionId, justIssued]);

  // Single interval for OTP validity countdown.
  useEffect(() => {
    if (!expiresAt || success) return undefined;

    const tick = () => {
      setRemainingSeconds(getOtpRemainingSeconds(expiresAt));
    };
    tick();
    expiryTimerRef.current = window.setInterval(tick, 1000);

    return () => {
      if (expiryTimerRef.current) {
        window.clearInterval(expiryTimerRef.current);
        expiryTimerRef.current = null;
      }
    };
  }, [expiresAt, success]);

  // Separate short resend cooldown (does not control OTP validity).
  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = window.setTimeout(
      () => setResendCooldown((prev) => Math.max(0, prev - 1)),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const otpExpired = remainingSeconds <= 0;
  const otpValue = otp.join("");
  const filledCount = otp.filter(Boolean).length;

  const handleChange = (index, value) => {
    if (otpExpired) return;
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    setError("");

    if (digit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    if (otpExpired) return;
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!pasted) return;

    const next = Array(OTP_LENGTH).fill("");
    pasted.split("").forEach((char, i) => {
      next[i] = char;
    });
    setOtp(next);
    setError("");

    const focusIndex = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIndex]?.focus();
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");

    if (otpExpired) {
      setError("This code has expired. Please request a new one.");
      return;
    }

    if (otpValue.length !== OTP_LENGTH) {
      setError("Please enter the full 6-digit code.");
      return;
    }

    if (!email) {
      setError("Email is missing. Please restart the verification flow.");
      return;
    }

    setLoading(true);

    try {
      const result = await verifyOtp({ email, otp: otpValue, purpose, sessionId });

      if (isResetFlow) {
        const nextSession = result?.sessionId || sessionId;
        const params = new URLSearchParams({
          email,
          sessionId: nextSession,
        });
        navigate(`/reset-password?${params.toString()}`, {
          replace: true,
          state: authLinkState(location),
        });
        return;
      }

      setSuccess(true);
      setLoading(false);
    } catch (err) {
      console.error("OTP verify error:", err?.response?.data ?? err);
      setError(getApiErrorMessage(err, "Invalid or expired code. Please try again."));
      setLoading(false);
    }
  };

  const handleResend = useCallback(async () => {
    if (resendCooldown > 0 || !email || resending) return;

    setResending(true);
    setError("");

    try {
      const result = await resendOtp({ email, purpose, sessionId });
      if (result?.otpSent === false || result?.success === false) {
        throw Object.assign(
          new Error(result?.message || "Unable to resend code. Please try again."),
          { response: { data: result } }
        );
      }

      const nextSession = result?.sessionId || sessionId;
      if (result?.sessionId) {
        setSessionId(result.sessionId);
        const params = new URLSearchParams(searchParams);
        params.set("sessionId", result.sessionId);
        navigate(`/verify-otp?${params.toString()}`, {
          replace: true,
          state: authLinkState(location),
        });
      }

      // Reset 10-minute OTP validity only after a successful resend.
      const nextExpiry = ensureOtpExpiry(email, purpose, nextSession, {
        forceReset: true,
      });
      setExpiresAt(nextExpiry);
      setRemainingSeconds(getOtpRemainingSeconds(nextExpiry));
      setOtp(Array(OTP_LENGTH).fill(""));
      setResendCooldown(OTP_RESEND_COOLDOWN_SECONDS);
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to resend code. Please try again."));
    } finally {
      setResending(false);
    }
  }, [
    resendCooldown,
    email,
    resending,
    purpose,
    sessionId,
    searchParams,
    navigate,
    location,
  ]);

  const backTo = isResetFlow ? "/forgot-password" : "/login";
  const backLabel = isResetFlow ? "Back to forgot password" : "Back to sign in";

  return (
    <AuthPageShell className="max-w-lg overflow-hidden" onClose={exitAuth}>
      {!email ? (
        <div className="text-center py-4">
          <div className="w-14 h-14 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-5 border border-red-100 shadow-sm">
            <span className="text-xl font-bold">!</span>
          </div>
          <h1 className="text-xl font-bold text-blue-950">Missing email</h1>
          <p className="text-slate-500 text-sm mt-2">
            Start from forgot password or sign up to receive a verification code.
          </p>
          <Link
            to="/forgot-password"
            state={authLinkState(location)}
            className="inline-flex mt-6 items-center justify-center w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:border-slate-300"
          >
            Go to forgot password
          </Link>
        </div>
      ) : success ? (
        <div className="text-center py-4">
          <div className="relative mx-auto mb-6 w-16 h-16">
            <div className="absolute inset-0 rounded-2xl bg-emerald-400/20 blur-md" aria-hidden="true" />
            <div className="relative w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-600/25">
              <AppIcon name="circle-check" size="xl" className="text-white" strokeWidth={2.25} />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-blue-950 tracking-tight">Email verified</h1>
          <p className="text-slate-500 text-sm mt-2 leading-relaxed max-w-sm mx-auto">
            Your account has been verified. You can now sign in.
          </p>
          <Link
            to="/login"
            state={authLinkState(location)}
            className="inline-flex mt-7 w-full items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white text-sm font-semibold py-3.5 px-4 shadow-lg shadow-blue-600/25 transition"
          >
            Continue to sign in
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-col items-center justify-center gap-2 mb-5">
            <img
              src="/images/upstart-logo.png"
              alt="Upstart"
              className="h-16 sm:h-20 w-auto object-contain"
            />
          </div>

          <div className="text-center mb-7">
            <h1 className="text-2xl sm:text-3xl font-bold text-blue-950 tracking-tight">
              {isResetFlow ? "Verify reset code" : "Verify your email"}
            </h1>
            <p className="text-slate-500 text-sm mt-2 leading-relaxed px-1">
              Enter the 6-digit code sent to
            </p>
            <EmailLine email={email} />
          </div>

          <div
            className={`mb-5 rounded-xl border px-4 py-3 text-center ${
              otpExpired
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-blue-100 bg-blue-50/80 text-slate-700"
            }`}
            role="status"
            aria-live="polite"
          >
            {otpExpired ? (
              <p className="text-sm font-semibold">
                OTP expired. Please request a new code.
              </p>
            ) : (
              <>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  Code expires in
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-blue-950">
                  {formatOtpCountdown(remainingSeconds)}
                </p>
                <p className="mt-1 text-xs text-slate-500">Maximum validity: 10 minutes</p>
              </>
            )}
          </div>

          <form onSubmit={handleVerify} className="space-y-6">
            <div className="rounded-2xl border border-blue-100/80 bg-gradient-to-b from-blue-50/80 to-white p-4 sm:p-5 shadow-inner">
              <div className="flex items-center justify-between mb-3 px-0.5">
                <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  Verification code
                </label>
                <span className="text-[11px] font-medium tabular-nums text-slate-400">
                  {filledCount}/{OTP_LENGTH}
                </span>
              </div>

              <div
                className="grid w-full grid-cols-6 gap-1.5 sm:gap-2.5"
                onPaste={handlePaste}
                role="group"
                aria-label="One-time verification code"
              >
                {otp.map((digit, index) => {
                  const isFilled = Boolean(digit);
                  const isActive = !isFilled && otp.slice(0, index).every(Boolean);

                  return (
                    <input
                      key={index}
                      ref={(el) => {
                        inputRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      maxLength={1}
                      value={digit}
                      disabled={otpExpired}
                      onChange={(e) => handleChange(index, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(index, e)}
                      className={[
                        "aspect-square w-full min-w-0 text-center text-base sm:text-lg font-bold rounded-xl border bg-white text-slate-900",
                        "transition duration-200 shadow-sm",
                        "focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 focus:bg-white focus:shadow-md",
                        "disabled:cursor-not-allowed disabled:opacity-50",
                        isFilled
                          ? "border-blue-300 bg-blue-50/60 text-blue-950"
                          : isActive
                            ? "border-blue-500 ring-1 ring-blue-500/30"
                            : "border-slate-200 hover:border-slate-300",
                      ].join(" ")}
                      aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
                    />
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="flex gap-3 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
                <span className="shrink-0 font-bold">!</span>
                <p>{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || otpExpired || otpValue.length !== OTP_LENGTH}
              className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 disabled:opacity-55 disabled:cursor-not-allowed disabled:hover:from-blue-600 disabled:hover:to-blue-500 text-white text-sm font-semibold py-3.5 px-4 shadow-lg shadow-blue-600/25 transition"
            >
              {loading
                ? "Verifying..."
                : otpExpired
                  ? "Code expired"
                  : isResetFlow
                    ? "Verify & continue"
                    : "Verify email"}
            </button>
          </form>

          <div className="mt-6 text-center rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3">
            <p className="text-sm text-slate-500">
              Didn&apos;t receive a code?{" "}
              {resendCooldown > 0 ? (
                <span className="font-semibold tabular-nums text-slate-400">
                  Resend in {resendCooldown}s
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="font-semibold text-blue-600 hover:text-blue-500 underline-offset-2 hover:underline disabled:opacity-60"
                >
                  {resending ? "Sending..." : "Resend code"}
                </button>
              )}
            </p>
          </div>
        </>
      )}

      <div className="mt-7 pt-1">
        <Link
          to={backTo}
          state={authLinkState(location)}
          className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:ring-offset-2"
        >
          {backLabel}
        </Link>
      </div>
    </AuthPageShell>
  );
}
