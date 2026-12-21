import React, { useEffect, useState } from "react";
import AppIcon from "./AppIcon";
import VerifiedBadge from "./VerifiedBadge";
import { isUserVerified, resolveMediaUrl } from "../../utils/profileUtils";

const ROLE_ICONS = {
  mentor: "graduation-cap",
  vendor: "store",
  courier: "truck",
  marketing: "megaphone",
  entrepreneur: "user",
  admin: "shield",
  default: "user",
};

const UPSTART_LOGO_SRC = "/images/upstart-logo.png";

export default function UserAvatar({
  user,
  name,
  role,
  imageUrl,
  isVerified,
  size = "md",
  shape = "rounded",
  className = "",
  showVerifiedBadge = true,
  /** Force Upstart logo (platform / admin support account). */
  usePlatformLogo = false,
}) {
  const displayName =
    name ?? user?.displayName ?? user?.userName ?? user?.username ?? user?.name ?? "?";
  const normalizedRole = String(role ?? user?.role ?? "").toLowerCase();
  const photoSrc = resolveMediaUrl(
    imageUrl ??
      user?.profileImageUrl ??
      user?.avatarUrl ??
      user?.profilePictureUrl ??
      user?.ProfileImageUrl ??
      user?.AvatarUrl
  );
  const isPlatformRole =
    normalizedRole === "admin" ||
    normalizedRole === "support" ||
    normalizedRole === "upstart" ||
    normalizedRole === "upstart-admin" ||
    normalizedRole === "upstart admin";
  // Explicit platform flag → Upstart logo. Otherwise prefer the peer's photo;
  // Admin / support roles with no image fall back to the Upstart brand logo.
  const platformLogo = Boolean(usePlatformLogo) || (isPlatformRole && !photoSrc);
  const resolvedSrc = platformLogo ? UPSTART_LOGO_SRC : photoSrc;
  const [src, setSrc] = useState(resolvedSrc);
  const verified =
    typeof isVerified === "boolean" ? isVerified : isUserVerified(user);

  useEffect(() => {
    setSrc(resolvedSrc);
  }, [resolvedSrc]);

  const box = {
    sm: "w-10 h-10",
    md: "w-12 h-12",
    lg: "w-14 h-14",
    xl: "w-24 h-24",
  };

  const iconSize = {
    sm: 18,
    md: 22,
    lg: 28,
    xl: 36,
  };

  const radius = shape === "circle" ? "rounded-full" : "rounded-2xl";
  const badgeSize = size === "xl" || size === "lg" ? "lg" : size === "sm" ? "sm" : "md";
  const roleIcon = ROLE_ICONS[normalizedRole] ?? ROLE_ICONS.default;
  const initial = (displayName.charAt(0) || "?").toUpperCase();
  const useInitial = roleIcon === "user";

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${box[size] ?? box.md} ${radius} overflow-hidden border border-slate-200 flex items-center justify-center font-bold text-slate-700 ${
          platformLogo
            ? "bg-white p-1.5"
            : "bg-gradient-to-br from-slate-100 to-slate-200"
        }`}
      >
        {src ? (
          <img
            src={src}
            alt={platformLogo ? "Upstart" : displayName}
            className={`h-full w-full ${platformLogo ? "object-contain" : "object-cover"}`}
            onError={() => setSrc(platformLogo ? null : null)}
          />
        ) : platformLogo ? (
          <img
            src={UPSTART_LOGO_SRC}
            alt="Upstart"
            className="h-full w-full object-contain p-0.5"
          />
        ) : useInitial ? (
          <span aria-hidden className="text-lg">
            {initial}
          </span>
        ) : (
          <AppIcon name={roleIcon} size={iconSize[size] ?? 22} className="text-slate-600" />
        )}
      </div>
      {showVerifiedBadge && verified && !platformLogo && (
        <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-white p-[1px] shadow-sm ring-1 ring-white">
          <VerifiedBadge isVerified size={badgeSize} />
        </span>
      )}
    </div>
  );
}
