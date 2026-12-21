import React from "react";
import { isEffectivelyVerified } from "../../utils/verificationStatus";

/**
 * Classic verified mark: solid blue circle with a white check.
 * Shown only when backend effective status is Verified.
 */
export default function VerifiedBadge({
  user,
  isVerified: isVerifiedProp,
  size = "md",
  className = "",
  showLabel = false,
}) {
  const verified =
    typeof isVerifiedProp === "boolean"
      ? isVerifiedProp
      : isEffectivelyVerified(user);

  if (!verified) return null;

  const sizes = {
    sm: 14,
    md: 18,
    lg: 22,
  };
  const px = sizes[size] ?? sizes.md;

  return (
    <span
      className={`inline-flex items-center gap-1 shrink-0 ${className}`}
      title="Verified by Upstart admin"
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden
        className="shrink-0"
      >
        <circle cx="12" cy="12" r="12" fill="#1d9bf0" />
        <path
          d="M7.2 12.4l3 3.1 6.6-6.7"
          stroke="#fff"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showLabel && (
        <span className="text-xs font-semibold text-sky-700">Verified</span>
      )}
    </span>
  );
}
