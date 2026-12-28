import React from "react";
import UserAvatar from "../../../src/components/ui/UserAvatar";
import VerificationStatusBadge from "../../../src/components/ui/VerificationStatusBadge";
import { hasVerificationInfo } from "../../../src/utils/verificationStatus";

export function EmptyState({ text, action = null }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="text-sm text-slate-500">{text}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function peerDisplayName(peer) {
  return (
    peer?.userName ||
    peer?.username ||
    peer?.fullName ||
    peer?.displayName ||
    "Member"
  );
}

export function ConnectionRow({ peer, onOpen, children }) {
  const name = peerDisplayName(peer);
  const role = peer?.role || "";
  const secondary =
    peer?.userName || peer?.username
      ? peer?.fullName && peer.fullName !== name
        ? peer.fullName
        : null
      : null;

  return (
    <div className="flex min-w-0 flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5 sm:py-4">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
      >
        <UserAvatar
          user={peer}
          name={name}
          role={role}
          size="md"
          shape="circle"
          showVerifiedBadge={false}
        />
        <div className="min-w-0">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <p className="truncate text-[15px] font-semibold text-[#0a66c2] hover:underline">
              {name}
            </p>
            {hasVerificationInfo(peer) ? <VerificationStatusBadge user={peer} /> : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {role ? (
              <span className="inline-flex rounded-full bg-[#e8f1fb] px-2 py-0.5 text-[11px] font-semibold capitalize tracking-wide text-[#0a66c2]">
                {role}
              </span>
            ) : null}
            {secondary ? (
              <span className="truncate text-xs text-slate-500">{secondary}</span>
            ) : null}
          </div>
        </div>
      </button>
      <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
        {children}
      </div>
    </div>
  );
}

/** "today", "3 days ago", "2 weeks ago"… API dates are UTC but may omit the "Z". */
function formatAge(value) {
  if (!value) return "";
  const raw = String(value);
  const date = new Date(/(Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : raw + "Z");
  if (Number.isNaN(date.getTime())) return "";
  const days = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (days < 1) return "today";
  const [count, unit] =
    days < 7
      ? [days, "day"]
      : days < 30
        ? [Math.floor(days / 7), "week"]
        : days < 365
          ? [Math.floor(days / 30), "month"]
          : [Math.floor(days / 365), "year"];
  return count + " " + unit + (count === 1 ? "" : "s") + " ago";
}

/** Pending request row: photo, full name, role + username, intro note, age. */
export function RequestRow({ peer, message, createdAt, sent = false, onOpen, children }) {
  const name = peer?.fullName || peerDisplayName(peer);
  const userName = peer?.userName && peer.userName !== name ? "@" + peer.userName : "";
  const age = formatAge(createdAt);

  return (
    <div className="flex min-w-0 items-center gap-3 px-4 py-4 transition hover:bg-slate-50 sm:gap-4 sm:px-5">
      <button
        type="button"
        onClick={onOpen}
        className="group flex min-w-0 flex-1 items-center gap-3 text-left sm:gap-4"
      >
        <UserAvatar
          user={peer}
          name={name}
          role={peer?.role}
          size="lg"
          shape="circle"
          showVerifiedBadge={false}
        />
        <div className="min-w-0">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <p className="min-w-0 break-words text-base text-slate-900">
              <span className="font-semibold group-hover:underline">{name}</span>
              {sent ? null : " wants to connect"}
            </p>
            {hasVerificationInfo(peer) ? (
              <VerificationStatusBadge user={peer} className="!py-0.5" />
            ) : null}
          </div>
          <p className="truncate text-sm text-slate-600">
            <span className="capitalize">{peer?.role}</span>
            {peer?.role && userName ? " · " : ""}
            {userName}
          </p>
          {message ? (
            <p className="mt-0.5 line-clamp-2 break-words text-sm text-slate-500">“{message}”</p>
          ) : null}
          {age ? (
            <p className="mt-0.5 text-xs text-slate-500">
              {sent ? "Sent" : "Received"} {age}
            </p>
          ) : null}
        </div>
      </button>
      <div className="flex shrink-0 flex-col-reverse items-center gap-1 sm:flex-row sm:gap-2">
        {children}
      </div>
    </div>
  );
}

export function peerFromRequest(request, direction) {
  if (direction === "incoming") {
    return request.requester?.userId ? request.requester : request.recipient;
  }
  return request.recipient?.userId ? request.recipient : request.requester;
}
