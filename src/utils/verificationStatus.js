/**
 * Authoritative VerificationStatus helpers.
 * Prefer backend VerificationStatus; fall back to IsVerified / IsRejected flags.
 */

export const VERIFICATION_STATUS = {
  VERIFIED: "Verified",
  REJECTED: "Rejected",
  UNVERIFIED: "Unverified",
};

function readFlag(value) {
  if (value === true || value === 1 || value === "1") return true;
  if (value === false || value === 0 || value === "0") return false;
  return null;
}

/**
 * Resolve effective status from a user/verification DTO.
 * @returns {"Verified"|"Rejected"|"Unverified"}
 */
export function resolveVerificationStatus(entity = {}) {
  const raw = String(
    entity.verificationStatus ?? entity.VerificationStatus ?? ""
  )
    .trim()
    .toLowerCase();

  const isRejected = readFlag(entity.isRejected ?? entity.IsRejected);
  const isVerified = readFlag(
    entity.isVerified ?? entity.IsVerified ?? entity.verified
  );

  if (isRejected === true || raw === "rejected" || raw === "denied") {
    return VERIFICATION_STATUS.REJECTED;
  }
  // Account approval wins over a document workflow of Pending or Submitted.
  if (isVerified === true || raw === "verified" || raw === "approved") {
    return VERIFICATION_STATUS.VERIFIED;
  }
  return VERIFICATION_STATUS.UNVERIFIED;
}

export function isEffectivelyVerified(entity) {
  return resolveVerificationStatus(entity) === VERIFICATION_STATUS.VERIFIED;
}

export function isEffectivelyRejected(entity) {
  return resolveVerificationStatus(entity) === VERIFICATION_STATUS.REJECTED;
}

export function isEffectivelyUnverified(entity) {
  return resolveVerificationStatus(entity) === VERIFICATION_STATUS.UNVERIFIED;
}

export function verificationBadgeClasses(status) {
  switch (status) {
    case VERIFICATION_STATUS.VERIFIED:
      return "bg-emerald-100 text-emerald-700";
    case VERIFICATION_STATUS.REJECTED:
      return "bg-red-100 text-red-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

export function verificationStatusExplanation(status) {
  switch (status) {
    case VERIFICATION_STATUS.VERIFIED:
      return "Your verification has been approved by Upstart.";
    case VERIFICATION_STATUS.REJECTED:
      return "Your verification documents were reviewed and rejected.";
    default:
      return "You have not successfully completed verification yet.";
  }
}
