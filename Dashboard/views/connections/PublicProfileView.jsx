import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import { goBack } from "../../../src/utils/browserBack";
import BookmarkButton from "../../components/bookmarks/BookmarkButton";
import MentorBookingModal from "../../components/bookings/MentorBookingModal";
import RequestQuoteModal from "../../components/inquiries/RequestQuoteModal";
import InquiryFormModal from "../../components/inquiries/InquiryFormModal";
import ConnectionActions from "../../components/connections/ConnectionActions";
import ConnectWarningDialog from "../../components/connections/ConnectWarningDialog";
import { fetchPublicProfileSafe } from "../../../src/api/profilesApi";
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
  const currentUserId = getCurrentUserId();

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    fetchPublicProfileSafe(userId)
      .then((detail) => setProfile(detail))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [userId]);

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
      <button
        type="button"
        onClick={() => goBack(navigate)}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-[#0a66c2]"
      >
        <AppIcon name="chevron-left" size="sm" className="!h-4 !w-4" />
        Back
      </button>

      <article className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
        {/* Cover */}
        <div className="relative h-40 overflow-hidden sm:h-48">
          <div className="absolute inset-0 bg-[linear-gradient(135deg,#0f172a_0%,#1e3a5f_42%,#0a66c2_100%)]" />
          <div
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "radial-gradient(circle at 18% 20%, rgba(125,211,252,0.45) 0%, transparent 42%), radial-gradient(circle at 88% 10%, rgba(255,255,255,0.18) 0%, transparent 36%), radial-gradient(circle at 70% 90%, rgba(56,189,248,0.22) 0%, transparent 40%)",
            }}
          />
          <div
            className="absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.35) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
            }}
          />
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
          <div className="-mt-12 flex flex-col gap-5 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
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
              <div className="flex flex-wrap items-center gap-2 sm:pb-1">
                <BookmarkButton
                  provider={{
                    userId: profile.userId ?? userId,
                    displayName: fullName,
                    role,
                  }}
                  className="!h-10 !w-10 !rounded-xl"
                />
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
                {isConnected ? (
                  <button
                    type="button"
                    onClick={() =>
                      openMessages?.(VIEW_KEYS.MESSAGES, {
                        userId: profile.userId ?? userId,
                        name: fullName,
                      })
                    }
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <AppIcon name="message-square" size="sm" className="!h-4 !w-4" />
                    Message
                  </button>
                ) : null}
                {!isSelf ? (
                  <button
                    type="button"
                    onClick={() => setInquiryOpen(true)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <AppIcon name="mail" size="sm" className="!h-4 !w-4" />
                    Ask Inquiry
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
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0a66c2] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#004182]"
                  >
                    <AppIcon name="calendar" size="sm" className="!h-4 !w-4" />
                    Book 1-on-1
                  </button>
                ) : null}
                {canRequestQuote ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuoteSubject("");
                      setQuoteOpen(true);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0a66c2] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#004182]"
                  >
                    <AppIcon name="mail" size="sm" className="!h-4 !w-4" />
                    {quoteActionLabel}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="mt-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.75rem]">
                {fullName}
              </h1>
              <VerificationStatusBadge
                user={{
                  isVerified: profile.isVerified,
                  verificationStatus: profile.verificationStatus,
                }}
              />
            </div>

            {headline ? (
              <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
                {headline}
              </p>
            ) : (
              <p className="mt-2 text-sm font-medium text-slate-500">{roleLabel}</p>
            )}

            {(minPrice || packages.length > 0) && role === ROLES.MENTOR ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {minPrice ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f1fb] px-3 py-1 text-xs font-semibold text-[#0a66c2]">
                    From {minPrice}
                  </span>
                ) : null}
                {packages.length > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                    {packages.length} package{packages.length === 1 ? "" : "s"}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {/* About */}
        <section className="public-profile-about border-t border-slate-100 bg-slate-50 px-5 py-7 sm:px-8">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white">
              <AppIcon name="file-text" size="sm" className="!h-3.5 !w-3.5" />
            </span>
            <h2 className="text-sm font-bold uppercase tracking-[0.16em] text-slate-500">
              About
            </h2>
          </div>
          {profile.bio ? (
            <p className="mt-4 max-w-2xl whitespace-pre-wrap text-[15px] leading-7 text-slate-700">
              {profile.bio}
            </p>
          ) : (
            <p className="mt-4 text-sm text-slate-400">No bio shared yet.</p>
          )}

          {packages.length > 0 ? (
            <div className="mt-8">
              <h3 className="text-sm font-bold uppercase tracking-[0.16em] text-slate-500">
                Packages
              </h3>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {packages.slice(0, 3).map((pkg) => (
                  <li
                    key={pkg.id ?? pkg.title}
                    className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
                  >
                    <p className="text-sm font-semibold text-slate-900">
                      {pkg.title || "Package"}
                    </p>
                    {pkg.sessions > 0 ? (
                      <p className="mt-1 text-xs font-medium text-slate-600">
                        {pkg.sessions} session{pkg.sessions === 1 ? "" : "s"}
                      </p>
                    ) : null}
                    {pkg.description ? (
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-500 line-clamp-4">
                        {pkg.description}
                      </p>
                    ) : null}
                    {formatMoney(pkg.price) ? (
                      <p className="mt-2 text-sm font-semibold text-[#0a66c2]">
                        {formatMoney(pkg.price)}
                        {pkg.priceUnit ? (
                          <span className="ml-1 text-xs font-medium text-slate-400">
                            / {pkg.priceUnit}
                          </span>
                        ) : null}
                      </p>
                    ) : null}
                    {canRequestQuote ? (
                      <button
                        type="button"
                        onClick={() => {
                          setQuoteSubject(`Quote for ${pkg.title || "package"}`);
                          setQuoteOpen(true);
                        }}
                        className="mt-3 inline-flex h-8 items-center rounded-lg bg-[#0a66c2] px-3 text-xs font-semibold text-white hover:bg-[#004182]"
                      >
                        {role === ROLES.VENDOR ? "Inquire" : "Select / Request quote"}
                      </button>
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
