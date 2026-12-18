/**
 * OTP countdown helpers — 10-minute validity window, persisted across re-renders.
 */

export const OTP_VALIDITY_SECONDS = 10 * 60;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

function storageKey(email, purpose, sessionId = "") {
  return `upstart.otpExpiresAt:${String(purpose || "signup")}:${String(
    email || ""
  ).toLowerCase()}:${String(sessionId || "default")}`;
}

export function readOtpExpiresAt(email, purpose, sessionId) {
  try {
    const raw = sessionStorage.getItem(storageKey(email, purpose, sessionId));
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeOtpExpiresAt(email, purpose, sessionId, expiresAt) {
  try {
    sessionStorage.setItem(
      storageKey(email, purpose, sessionId),
      String(expiresAt)
    );
  } catch {
    /* ignore quota / private mode */
  }
}

/** Start or resume a 10-minute OTP window. An already-expired saved time starts a new window. */
export function ensureOtpExpiry(email, purpose, sessionId, { forceReset = false } = {}) {
  const now = Date.now();
  if (!forceReset) {
    const existing = readOtpExpiresAt(email, purpose, sessionId);
    if (existing != null && existing > now) return existing;
  }
  const expiresAt = now + OTP_VALIDITY_SECONDS * 1000;
  writeOtpExpiresAt(email, purpose, sessionId, expiresAt);
  return expiresAt;
}

export function getOtpRemainingSeconds(expiresAt) {
  if (!expiresAt) return 0;
  return Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
}

export function formatOtpCountdown(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
