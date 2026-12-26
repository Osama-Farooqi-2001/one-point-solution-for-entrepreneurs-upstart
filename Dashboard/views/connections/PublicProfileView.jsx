import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import BookmarkButton from "../../components/bookmarks/BookmarkButton";
import MentorBookingModal from "../../components/bookings/MentorBookingModal";
import RequestQuoteModal from "../../components/inquiries/RequestQuoteModal";
import InquiryFormModal from "../../components/inquiries/InquiryFormModal";
import ConnectionActions from "../../components/connections/ConnectionActions";
import ConnectWarningDialog from "../../components/connections/ConnectWarningDialog";
import { fetchPublicProfileSafe, uploadBannerImage } from "../../../src/api/profilesApi";
import { normalizeRole, ROLES } from "../../constants/roles";
import UserAvatar from "../../../src/components/ui/UserAvatar";
import VerificationStatusBadge from "../../../src/components/ui/VerificationStatusBadge";
import AppIcon from "../../../src/components/ui/AppIcon";
import {
  CONNECTION_STATUS,
  getCurrentUserId,
  normalizeConnectionStatus,
} from "../../../src/utils/connectionRules";
import { VIEW_KEYS } from "../../constants/views";
import { useDashboardNavigationContext } from "../../context/DashboardNavigationContext";
import { useToast } from "../../../src/components/ui/ToastProvider";

const ROLE_LABEL = {
  [ROLES.ENTREPRENEUR]: "Entrepreneur",
  [ROLES.MENTOR]: "Mentor",
  [ROLES.VENDOR]: "Vendor",
  [ROLES.MARKETING]: "Marketing agency",
  [ROLES.COURIER]: "Courier",
  [ROLES.ADMIN]: "Admin",
  [ROLES.USER]: "Entrepreneur",
};

const ROLE_ICON = {
  [ROLES.MENTOR]: "graduation-cap",
  [ROLES.VENDOR]: "store",
  [ROLES.MARKETING]: "megaphone",
  [ROLES.COURIER]: "truck",
  [ROLES.ENTREPRENEUR]: "rocket",
  [ROLES.USER]: "rocket",
};

function formatMoney(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return null;
  return `PKR ${n.toLocaleString()}`;
}

/**
 * Public profile showcase — name, role, bio, and actions.
 * Connection actions live here (not on Find cards). Favorite stays separate.
 */
export default function PublicProfileView({
  userId,
  currentUserRole,
  navigateToView,
}) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const nav = useDashboardNavigationContext();
  const openMessages = navigateToView ?? nav?.navigateToView;
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteSubject, setQuoteSubject] = useState("");
  const [connectionGateOpen, setConnectionGateOpen] = useState(false);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [bannerUploading, setBannerUploading] = useState(false);
  const currentUserId = getCurrentUserId();

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    fetchPublicProfileSafe(userId)
      .then((detail) => setProfile(detail))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [userId]);

  const handleBannerUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"];
    if (!validTypes.includes(file.type)) {
      showToast({
        title: "Invalid file type",
        description: "Please upload a JPG, PNG, WebP, or GIF image",
        tone: "error",
      });
      return;
    }

    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      showToast({
        title: "File too large",
        description: "Image must be smaller than 5MB",
        tone: "error",
      });
      return;
    }

    setBannerUploading(true);
    try {
      const { bannerImageUrl } = await uploadBannerImage(file);
      // Keep the public profile as loaded; the upload returns the private one.
      setProfile((prev) => ({ ...prev, bannerImageUrl }));
      showToast({ title: "Banner updated!", tone: "success" });
    } catch (err) {
      showToast({
        title: "Banner upload failed",
        description: err.message || "Please try again",
        tone: "error",
      });
    } finally {
      setBannerUploading(false);
    }
  };

  const role = normalizeRole(profile?.role);
  const viewerRole = normalizeRole(currentUserRole);
  const isEntrepreneurViewer =
    viewerRole === ROLES.ENTREPRENEUR ||
    viewerRole === ROLES.USER ||
    viewerRole === "user";
  const canBook = isEntrepreneurViewer && role === ROLES.MENTOR;
  const canRequestQuote =
    isEntrepreneurViewer &&
    (role === ROLES.VENDOR ||
      role === ROLES.MENTOR ||
      role === ROLES.MARKETING ||
      role === ROLES.COURIER);
  const quoteIntent = role === ROLES.VENDOR ? "vendor" : "pricing";
  const quoteActionLabel =
    role === ROLES.VENDOR || role === ROLES.MENTOR ? "Inquiry" : "Request quote";
  const isSelf = Boolean(
    userId && currentUserId && String(userId) === String(currentUserId)
  );
  const isConnected =
    normalizeConnectionStatus(profile?.connectionStatus) ===
    CONNECTION_STATUS.ACCEPTED;

  if (!userId) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">
        Select a member to view their public profile.
      </div>
    );
  }

  if (loading) {
    return <LoadingInline label="Loading profile…" />;
  }
  if (!profile) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">
        Profile not found.
      </div>
    );
  }

  const fullName = profile.fullName || profile.displayName || "Member";
  const roleLabel = ROLE_LABEL[role] ?? "Member";
  const roleIcon = ROLE_ICON[role] ?? "briefcase";
  const headline =
    profile.headline ||
    profile.tagline ||
    profile.specialty ||
    profile.primaryCategory ||
    "";
  const minPrice = formatMoney(
    profile.minPrice ?? profile.hourlyRate ?? profile.startingPrice ?? profile.price
  );
  const packages = Array.isArray(profile.packages) ? profile.packages : [];

  return (
    <div className="mx-auto max-w-3xl animate-[fadeIn_280ms_ease-out]">
      <article className="overflow-hidden rounded-2xl border border-slate-200/50 bg-white shadow-lg">
        {/* Cover - Enhanced LinkedIn Style */}
        <div
          className="relative h-48 overflow-hidden bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 sm:h-56 group cursor-pointer"
          style={
            profile?.bannerImageUrl
              ? {
                  backgroundImage: `url('${profile.bannerImageUrl}')`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : {}
          }
        >
          {/* Animated gradient overlay */}
          {!profile?.bannerImageUrl && (
            <div
              className="absolute inset-0 opacity-50"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 20% 25%, rgba(255,255,255,0.3) 0%, transparent 50%), radial-gradient(circle at 85% 15%, rgba(255,255,255,0.2) 0%, transparent 40%)",
              }}
            />
          )}

          {/* Upload banner button - only for own profile */}
          {isSelf && (
            <label className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/30 transition-colors cursor-pointer">
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.gif"
                onChange={handleBannerUpload}
                disabled={bannerUploading}
                className="hidden"
              />
              <div className="text-white text-center opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="text-sm font-semibold">Change Banner</div>
                <div className="text-xs mt-1">Click to upload</div>
              </div>
            </label>
          )}

          <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between sm:left-8 sm:right-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-md ring-1 ring-white/20">
              <AppIcon name={roleIcon} size="sm" className="!h-3.5 !w-3.5" />
              {roleLabel}
            </span>
            {isConnected ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-50 ring-1 ring-emerald-200/40 backdrop-blur-md">
                <AppIcon name="circle-check" size="sm" className="!h-3.5 !w-3.5" />
                Connected
              </span>
            ) : null}
          </div>
        </div>

        {/* Identity */}
        <div className="relative px-5 pb-6 sm:px-8">
          <div className="-mt-12 flex flex-col gap-6 sm:-mt-14 sm:flex-row sm:items-start sm:justify-between">
            <div className="relative w-fit">
              <div className="rounded-[1.35rem] bg-white p-1.5 shadow-lg ring-1 ring-slate-200/80">
                <UserAvatar
                  user={{
                    profileImageUrl: profile.profileImageUrl,
                    displayName: fullName,
                    role,
                  }}
                  name={fullName}
                  role={role}
                  size="xl"
                  shape="rounded"
                  showVerifiedBadge={false}
                />
              </div>
            </div>

            {!isSelf ? (
              <div className="w-full space-y-4">
                {/* Primary Action Row */}
                <div className="flex flex-wrap items-center gap-3">
                  <ConnectionActions
                    targetUser={{
                      userId: profile.userId ?? userId,
                      id: profile.userId ?? userId,
                      fullName,
                      displayName: fullName,
                      role,
                      isVerified: profile.isVerified,
                      verificationStatus: profile.verificationStatus,
                    }}
                    currentUserRole={currentUserRole}
                    currentUserId={currentUserId}
                  />
                  {/* Bookmark on right */}
                  <div className="ml-auto">
                    <BookmarkButton
                      provider={{
                        userId: profile.userId ?? userId,
                        displayName: fullName,
                        role,
                      }}
                      className="!h-11 !w-11 !rounded-lg"
                    />
                  </div>
                </div>

                {/* Secondary Actions Row */}
                <div className="flex flex-wrap items-center gap-3">
                  {isConnected ? (
                    <button
                      type="button"
                      onClick={() =>
                        openMessages?.(VIEW_KEYS.MESSAGES, {
                          userId: profile.userId ?? userId,
                          name: fullName,
                        })
                      }
                      className="inline-flex h-11 items-center gap-2 rounded-lg bg-blue-50 border border-blue-300 px-5 text-sm font-semibold text-blue-700 hover:bg-blue-100 transition-all"
                    >
                      <AppIcon name="message-square" size="sm" className="!h-4 !w-4" />
                      Message
                    </button>
                  ) : null}
                  {!isSelf ? (
                    <button
                      type="button"
                      onClick={() => setInquiryOpen(true)}
                      className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-all"
                    >
                      <AppIcon name="mail" size="sm" className="!h-4 !w-4" />
                      Inquiry
                    </button>
                  ) : null}
                  {canBook ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (isConnected) {
                          setBookingOpen(true);
                          return;
                        }
                        setConnectionGateOpen(true);
                      }}
                      className="inline-flex h-11 items-center gap-2 rounded-lg bg-gradient-to-r from-blue-500 to-blue-600 px-6 text-sm font-semibold text-white hover:from-blue-600 hover:to-blue-700 transition-all shadow-sm"
                    >
                      <AppIcon name="calendar" size="sm" className="!h-4 !w-4" />
                      Book Now
                    </button>
                  ) : null}
                  {canRequestQuote ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuoteSubject("");
                        setQuoteOpen(true);
                      }}
                      className="inline-flex h-11 items-center gap-2 rounded-lg bg-gradient-to-r from-blue-500 to-blue-600 px-6 text-sm font-semibold text-white hover:from-blue-600 hover:to-blue-700 transition-all shadow-sm"
                    >
                      <AppIcon name="mail" size="sm" className="!h-4 !w-4" />
                      {quoteActionLabel}
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          <div className="mt-6">
            {/* Name and Verification */}
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-4xl font-bold text-slate-900 sm:text-5xl">
                {fullName}
              </h1>
              <VerificationStatusBadge
                user={{
                  isVerified: profile.isVerified,
                  verificationStatus: profile.verificationStatus,
                }}
              />
            </div>

            {/* Headline/Role */}
            {headline ? (
              <p className="mt-3 max-w-3xl text-lg font-medium leading-relaxed text-slate-700">
                {headline}
              </p>
            ) : (
              <p className="mt-3 text-lg font-medium text-slate-600">{roleLabel}</p>
            )}

            {/* Stats/Pricing for Mentors */}
            {(minPrice || packages.length > 0) && role === ROLES.MENTOR ? (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {minPrice ? (
                  <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-4 py-2 border border-blue-200">
                    <span className="text-sm font-semibold text-blue-900">From</span>
                    <span className="text-lg font-bold text-blue-600">{minPrice}</span>
                  </div>
                ) : null}
                {packages.length > 0 ? (
                  <div className="flex items-center gap-2 rounded-lg bg-purple-50 px-4 py-2 border border-purple-200">
                    <span className="text-sm font-semibold text-purple-900">
                      {packages.length} package{packages.length === 1 ? "" : "s"}
                    </span>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {/* About */}
        <section className="public-profile-about border-t border-slate-200 px-5 py-8 sm:px-8">
          <h2 className="text-xl font-bold text-slate-900">About</h2>
          {profile.bio ? (
            <p className="mt-4 max-w-3xl whitespace-pre-wrap text-base leading-8 text-slate-700">
              {profile.bio}
            </p>
          ) : (
            <p className="mt-4 text-sm text-slate-400">No bio shared yet.</p>
          )}

          {packages.length > 0 ? (
            <div className="mt-10">
              <h3 className="text-xl font-bold text-slate-900">
                {role === ROLES.MENTOR ? "Mentorship Packages" : "Service Packages"}
              </h3>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {packages.slice(0, 3).map((pkg) => (
                  <li
                    key={pkg.id ?? pkg.title}
                    className="group rounded-xl border border-slate-200 bg-white px-5 py-5 shadow-sm hover:shadow-md hover:border-blue-300 transition-all"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="text-base font-bold text-slate-900">
                          {pkg.title || "Package"}
                        </p>
                        {pkg.sessions > 0 ? (
                          <p className="mt-1 text-sm font-medium text-slate-600">
                            • {pkg.sessions} session{pkg.sessions === 1 ? "" : "s"}
                          </p>
                        ) : null}
                      </div>
                      {formatMoney(pkg.price) ? (
                        <p className="text-lg font-bold text-blue-600">
                          {formatMoney(pkg.price).split(" ")[1]}
                        </p>
                      ) : null}
                    </div>
                    {pkg.description ? (
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600 line-clamp-3">
                        {pkg.description}
                      </p>
                    ) : null}
                    {formatMoney(pkg.price) && pkg.priceUnit ? (
                      <p className="mt-2 text-xs text-slate-500">
                        / {pkg.priceUnit}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </article>

      <ConnectWarningDialog
        open={connectionGateOpen}
        variant="connectionRequired"
        targetName={fullName}
        onCancel={() => setConnectionGateOpen(false)}
        onConnect={() => {
          setConnectionGateOpen(false);
          showToast({
            title: "Connect first",
            description:
              "Send a connection request, then book your 1-on-1 session.",
            tone: "warning",
          });
        }}
      />

      {canRequestQuote ? (
        <RequestQuoteModal
          open={quoteOpen}
          onClose={() => setQuoteOpen(false)}
          provider={{
            userId: profile.userId ?? userId,
            displayName: fullName,
            username: profile.username,
          }}
          initialSubject={quoteSubject}
          initialCategory={role === ROLES.VENDOR ? "BulkQuote" : role === ROLES.MENTOR ? "General" : "Pricing"}
          intent={quoteIntent}
          onSent={(inquiry) => {
            setQuoteOpen(false);
            openMessages?.(VIEW_KEYS.MESSAGES, {
              inquiryId: inquiry?.inquiryId,
              filter: "deal",
            });
          }}
        />
      ) : null}

      {canBook && isConnected && bookingOpen ? (
        <MentorBookingModal
          onClose={() => setBookingOpen(false)}
          navigateToView={openMessages}
          onSuccess={(msg) => {
            showToast(msg || "Session booked");
            setBookingOpen(false);
          }}
          mentor={{
            userId: profile.userId,
            displayName: fullName,
            role,
            headline: profile.headline ?? profile.tagline,
            tagline: profile.tagline,
            specialty: profile.specialty ?? profile.primaryCategory,
            minPrice:
              profile.minPrice ?? profile.hourlyRate ?? profile.startingPrice,
            startingPrice: profile.startingPrice,
            hourlyRate: profile.hourlyRate,
            price: profile.price ?? profile.minPrice,
            packages: profile.packages ?? [],
            packageName:
              profile.packageName ??
              profile.packages?.[0]?.title ??
              profile.serviceTitle ??
              profile.headline ??
              "1:1 Mentorship Session",
          }}
        />
      ) : null}

      {inquiryOpen ? (
        <InquiryFormModal
          toUserId={profile.userId ?? userId}
          toName={fullName}
          onClose={() => setInquiryOpen(false)}
          onInquiryCreated={(inquiry) => {
            setInquiryOpen(false);
            openMessages?.(VIEW_KEYS.MESSAGES, {
              inquiryId: inquiry?.inquiryId,
              filter: "deal",
            });
          }}
        />
      ) : null}

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
