import React, { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import UserAvatar from "../../../src/components/ui/UserAvatar";
import VerificationStatusBadge from "../../../src/components/ui/VerificationStatusBadge";
import { hasVerificationInfo } from "../../../src/utils/verificationStatus";
import ResponsiveGrid from "../../../src/components/ui/ResponsiveGrid";
import MentorBookingModal from "../../components/bookings/MentorBookingModal";
import { useToast } from "../../../src/components/ui/ToastProvider";
import { useBreakpoint } from "../../../src/hooks/useMediaQuery";
import {
  fetchConnectedUsers,
  getConnectionApiMessage,
} from "../../../src/api/connectionsApi";
import { normalizeRole, ROLES } from "../../constants/roles";
import { VIEW_KEYS } from "../../constants/views";

function isMentorPeer(peer) {
  return normalizeRole(peer?.role) === ROLES.MENTOR;
}

/**
 * Entrepreneur Mentor Hub — only mentors with an established connection.
 */
export default function MentorHubView({ onOpenProfile, navigateToView }) {
  const { showToast } = useToast();
  const { isMobile, isCoarsePointer } = useBreakpoint();
  const [mentors, setMentors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedMentor, setSelectedMentor] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const peers = await fetchConnectedUsers();
      setMentors((Array.isArray(peers) ? peers : []).filter(isMentorPeer));
    } catch (err) {
      setMentors([]);
      setError(getConnectionApiMessage(err, "Unable to load connected mentors."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const countLabel = useMemo(() => {
    if (loading) return "Loading…";
    if (mentors.length === 1) return "1 connected mentor";
    return `${mentors.length} connected mentors`;
  }, [loading, mentors.length]);

  const touchTarget = isCoarsePointer || isMobile ? "min-h-11" : "h-9";

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl">
      <PageHeader
        title="Mentor Hub"
        icon="graduation-cap"
        subtitle=""
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p className="min-w-0 text-sm text-slate-500">{countLabel}</p>
        <button
          type="button"
          onClick={() => navigateToView?.(VIEW_KEYS.FIND_MENTORS)}
          className="shrink-0 self-start text-sm font-semibold text-[#0a66c2] hover:underline"
        >
          Find more mentors
        </button>
      </div>

      {loading ? (
        <LoadingInline label="Loading Mentor Hub…" />
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700 sm:px-4">
          {error}
        </div>
      ) : mentors.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center sm:px-6 sm:py-12">
          <p className="text-sm font-semibold text-slate-800">No connected mentors yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Connect with a mentor from Find Mentors, then they will appear here.
          </p>
          <button
            type="button"
            onClick={() => navigateToView?.(VIEW_KEYS.FIND_MENTORS)}
            className={`mt-4 inline-flex ${touchTarget} items-center justify-center rounded-full bg-[#0a66c2] px-5 text-sm font-semibold text-white hover:bg-[#004182]`}
          >
            Find Mentors
          </button>
        </div>
      ) : (
        <ResponsiveGrid as="ul" mobile={1} tablet={2} desktop={3} gapClassName="gap-3">
          {mentors.map((mentor) => {
            const name =
              mentor.fullName || mentor.displayName || mentor.username || "Mentor";
            const userId = mentor.userId || mentor.id;
            return (
              <li
                key={userId || mentor.connectionId}
                className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4"
              >
                <button
                  type="button"
                  onClick={() =>
                    userId &&
                    onOpenProfile?.(VIEW_KEYS.PUBLIC_PROFILE, { userId })
                  }
                  className="flex min-w-0 items-center gap-3 text-left"
                >
                  <UserAvatar
                    user={mentor}
                    name={name}
                    role={ROLES.MENTOR}
                    size="lg"
                    shape="circle"
                    showVerifiedBadge={false}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <p className="truncate text-[15px] font-semibold text-[#0a66c2] hover:underline">
                        {name}
                      </p>
                      {hasVerificationInfo(mentor) ? (
                        <VerificationStatusBadge user={mentor} />
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-sm capitalize text-slate-600">Mentor</p>
                    {mentor.connectedAt ? (
                      <p className="mt-1 text-xs text-slate-400">
                        Connected{" "}
                        {new Date(mentor.connectedAt).toLocaleDateString(undefined, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                    ) : null}
                  </div>
                </button>

                <div className="mt-4 flex min-w-0 flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() => setSelectedMentor(mentor)}
                    className={`inline-flex ${touchTarget} w-full flex-1 items-center justify-center rounded-full bg-[#0a66c2] px-3 text-sm font-semibold text-white hover:bg-[#004182] sm:w-auto`}
                  >
                    Book session
                  </button>
                  <div className="flex min-w-0 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        navigateToView?.(VIEW_KEYS.MESSAGES, {
                          userId,
                          name,
                        })
                      }
                      className={`inline-flex ${touchTarget} flex-1 items-center justify-center rounded-full border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50`}
                    >
                      Message
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        userId &&
                        onOpenProfile?.(VIEW_KEYS.PUBLIC_PROFILE, { userId })
                      }
                      className={`inline-flex ${touchTarget} flex-1 items-center justify-center rounded-full border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50`}
                    >
                      Profile
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ResponsiveGrid>
      )}

      {selectedMentor && (
        <MentorBookingModal
          mentor={{
            ...selectedMentor,
            id: selectedMentor.userId || selectedMentor.id,
            userId: selectedMentor.userId || selectedMentor.id,
            displayName:
              selectedMentor.fullName ||
              selectedMentor.displayName ||
              selectedMentor.username,
          }}
          navigateToView={navigateToView}
          onClose={() => setSelectedMentor(null)}
          onSuccess={(msg) => {
            showToast?.(msg || "Session booked");
            setSelectedMentor(null);
            navigateToView?.(VIEW_KEYS.MENTOR_SESSIONS);
          }}
        />
      )}
    </div>
  );
}
