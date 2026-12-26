import React, { useCallback, useEffect, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import { useToast } from "../../../src/components/ui/ToastProvider";
import { useDashboardNavigationContext } from "../../context/DashboardNavigationContext";
import { VIEW_KEYS } from "../../constants/views";
import {
  acceptConnectionRequest,
  cancelConnectionRequest,
  declineConnectionRequest,
  fetchIncomingConnectionRequests,
  fetchOutgoingConnectionRequests,
  getConnectionApiMessage,
} from "../../../src/api/connectionsApi";
import {
  CONNECTION_STATUS,
  normalizeConnectionStatus,
} from "../../../src/utils/connectionRules";
import {
  ConnectionRow,
  EmptyState,
  peerFromRequest,
} from "../../components/connections/ConnectionListParts";

/**
 * Pending approvals (incoming) + sent requests waiting for a response.
 */
export default function ConnectionRequestsView() {
  const { showToast } = useToast();
  const { navigateToView } = useDashboardNavigationContext();
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const results = await Promise.allSettled([
        fetchIncomingConnectionRequests(),
        fetchOutgoingConnectionRequests(),
      ]);
      const [inResult, outResult] = results;
      const failed = results.filter((r) => r.status === "rejected");
      if (failed.length === results.length) {
        throw failed[0].reason;
      }
      if (failed.length) {
        showToast({
          title: "Some requests failed to load",
          description: getConnectionApiMessage(
            failed[0].reason,
            "Please refresh and try again."
          ),
          tone: "error",
        });
      }

      const inReqs = inResult.status === "fulfilled" ? inResult.value : [];
      const outReqs = outResult.status === "fulfilled" ? outResult.value : [];

      setIncoming(
        (Array.isArray(inReqs) ? inReqs : []).filter(
          (r) => normalizeConnectionStatus(r.status) === CONNECTION_STATUS.PENDING
        )
      );
      setOutgoing(
        (Array.isArray(outReqs) ? outReqs : []).filter(
          (r) => normalizeConnectionStatus(r.status) === CONNECTION_STATUS.PENDING
        )
      );
    } catch (err) {
      setIncoming([]);
      setOutgoing([]);
      setError(getConnectionApiMessage(err, "Unable to load connection requests."));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openProfile = (userId) => {
    if (!userId) return;
    navigateToView?.(VIEW_KEYS.PUBLIC_PROFILE, { userId });
  };

  const runAction = async (id, action, successMessage) => {
    if (!id || busyId) return;
    setBusyId(id);
    try {
      await action(id);
      showToast(successMessage);
      await load();
    } catch (err) {
      showToast(getConnectionApiMessage(err, "Action failed."), { tone: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = incoming.length + outgoing.length;

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl">
      <div className="mb-6 flex flex-col gap-4">
        <PageHeader
          title="Connection Requests"
          icon="handshake"
          subtitle="Manage your pending connection requests"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-blue-50 dark:bg-slate-800 border border-blue-200 dark:border-slate-700 px-4 py-3 sm:px-5">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {loading
                ? "Loading…"
                : pendingCount === 0
                  ? "All caught up!"
                  : pendingCount === 1
                    ? "1 pending request"
                    : `${pendingCount} pending requests`}
            </p>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {incoming.length > 0 && outgoing.length > 0
                ? `${incoming.length} incoming, ${outgoing.length} sent`
                : incoming.length > 0
                  ? `${incoming.length} waiting for your response`
                  : outgoing.length > 0
                    ? `${outgoing.length} waiting for their response`
                    : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-700 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition hover:border-[#0a66c2]/40 dark:hover:border-blue-400 hover:text-[#0a66c2] dark:hover:text-blue-300 disabled:opacity-50"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingInline label="Loading requests…" />
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : (
        <div className="space-y-6">
          {/* INVITATIONS SECTION */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-emerald-50 to-teal-50 px-4 py-4 sm:px-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  ✋ Invitations
                  <span className="ml-2 inline-flex items-center justify-center rounded-full bg-emerald-100 h-6 w-6 text-xs font-bold text-emerald-700">
                    {incoming.length}
                  </span>
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {incoming.length === 0
                    ? "No pending invitations"
                    : incoming.length === 1
                      ? "1 person wants to connect with you"
                      : `${incoming.length} people want to connect with you`}
                </p>
              </div>
            </div>
            {incoming.length === 0 ? (
              <EmptyState text="No pending invitations." />
            ) : (
              <ul className="divide-y divide-slate-200">
                {incoming.map((request) => {
                  const peer = peerFromRequest(request, "incoming");
                  return (
                    <li key={request.id}>
                      <ConnectionRow
                        peer={peer}
                        message={request.message}
                        onOpen={() => openProfile(peer?.userId)}
                      >
                        <button
                          type="button"
                          disabled={busyId === request.id}
                          onClick={() =>
                            runAction(
                              request.id,
                              acceptConnectionRequest,
                              "✓ Connection accepted!"
                            )
                          }
                          className="inline-flex h-9 items-center justify-center rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700 transition disabled:opacity-50"
                        >
                          {busyId === request.id ? "Processing…" : "Accept"}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === request.id}
                          onClick={() =>
                            runAction(
                              request.id,
                              declineConnectionRequest,
                              "Invitation declined"
                            )
                          }
                          className="inline-flex h-9 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
                        >
                          {busyId === request.id ? "Processing…" : "Ignore"}
                        </button>
                      </ConnectionRow>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* SENT REQUESTS SECTION */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-amber-50 to-orange-50 px-4 py-4 sm:px-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  📤 Sent Requests
                  <span className="ml-2 inline-flex items-center justify-center rounded-full bg-amber-100 h-6 w-6 text-xs font-bold text-amber-700">
                    {outgoing.length}
                  </span>
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {outgoing.length === 0
                    ? "No pending requests"
                    : outgoing.length === 1
                      ? "Waiting for 1 response"
                      : `Waiting for ${outgoing.length} responses`}
                </p>
              </div>
            </div>
            {outgoing.length === 0 ? (
              <EmptyState text="No outgoing connection requests." />
            ) : (
              <ul className="divide-y divide-slate-200">
                {outgoing.map((request) => {
                  const peer = peerFromRequest(request, "outgoing");
                  return (
                    <li key={request.id}>
                      <ConnectionRow
                        peer={peer}
                        message={request.message}
                        badge="Pending"
                        onOpen={() => openProfile(peer?.userId)}
                      >
                        <button
                          type="button"
                          disabled={busyId === request.id}
                          onClick={() =>
                            runAction(
                              request.id,
                              cancelConnectionRequest,
                              "Request withdrawn"
                            )
                          }
                          className="inline-flex h-9 items-center justify-center rounded-full border border-amber-300 bg-amber-50 px-5 text-sm font-semibold text-amber-700 hover:bg-amber-100 transition disabled:opacity-50"
                        >
                          {busyId === request.id ? "Processing…" : "Withdraw"}
                        </button>
                      </ConnectionRow>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
