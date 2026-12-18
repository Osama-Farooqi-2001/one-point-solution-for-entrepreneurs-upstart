import React from "react";

/** Derive a display status (key + label + tone) from a mapped marketplace item. */
export function productStatusInfo(product) {
  const status = String(product?.status || "").toLowerCase();
  const approval = String(product?.approvalStatus || "").toLowerCase();
  const combined = `${status} ${approval}`;

  if (combined.includes("reject")) {
    return { key: "rejected", label: "Rejected", tone: "red" };
  }
  if (combined.includes("draft")) {
    return { key: "draft", label: "Draft", tone: "slate" };
  }
  if (product?.isActive === false || combined.includes("inactive") || combined.includes("archived")) {
    return { key: "inactive", label: "Inactive", tone: "slate" };
  }
  return { key: "active", label: "Active", tone: "green" };
}

export default function ProductStatusBadge({ product, className = "" }) {
  const info = productStatusInfo(product);
  return (
    <span
      className={`tone-chip tone-chip--${info.tone} uppercase tracking-wide ${className}`.trim()}
    >
      {info.label}
    </span>
  );
}
