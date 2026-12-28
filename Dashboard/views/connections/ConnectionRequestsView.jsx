import React, { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import AppIcon from "../../../src/components/ui/AppIcon";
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
  EmptyState,
  RequestRow,
  peerFromRequest,
} from "../../components/connections/ConnectionListParts";

const TABS = [
  { id: "requests", label: "Requests" },
  { id: "sent", label: "Sent" },
];

const TEXT_BUTTON =
  "inline-flex h-9 items-center justify-center rounded-full px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50";
const ACCEPT_BUTTON =
  "inline-flex h-9 items-center justify-center rounded-full border border-[#0a66c2] px-5 text-sm font-semibold text-[#0a66c2] transition hover:bg-blue-50 disabled:opacity-50 dark:border-blue-400 dark:text-blue-400";

function pendingOnly(list) {
  return (Array.isArray(list) ? list : []).filter(
    (r) => normalizeConnectionStatus(r.status) === CONNECTION_STATUS.PENDING
  );
}

/**
 * Connection requests, split into received ("Requests") and "Sent" tabs.
 * The open tab lives in the URL so Back from a profile returns to it.
 */
export default function ConnectionRequestsView() {
  const { showToast } = useToast();
  const { navigateToView, viewParams } = useDashboardNavigationContext();
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [roleFilter, setRoleFilter] = useState("all");

  const activeTab = viewParams?.tab === "sent" ? "sent" : "requests";
  const isSent = activeTab === "sent";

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
      setIncoming(pendingOnly(inResult.value));
      setOutgoing(pendingOnly(outResult.value));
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

  const rows = useMemo(
    () =>
      (isSent ? outgoing : incoming).map((request) => ({
        request,
        peer: peerFromRequest(request, isSent ? "outgoing" : "incoming"),
      })),
    [isSent, incoming, outgoing]
  );

  const roleCounts = useMemo(() => {
    const counts = new Map();
    rows.forEach(({ peer }) => {
      if (peer?.role) counts.set(peer.role, (counts.get(peer.role) ?? 0) + 1);
    });
    return [...counts];
  }, [rows]);

  // Fall back to "all" once the last request of the chosen role is handled.
  const activeRole = roleCounts.some(([role]) => role === roleFilter) ? roleFilter : "all";
  const visibleRows =
    activeRole === "all" ? rows : rows.filter(({ peer }) => peer?.role === activeRole);

  const selectTab = (tab) => {
    if (tab === activeTab) return;
    setRoleFilter("all");
    navigateToView?.(VIEW_KEYS.CONNECTION_REQUESTS, tab === "sent" ? { tab } : {});
  };

  const openProfile = (userId) => {
    if (!userId) return;
    navigateToView?.(VIEW_KEYS.PUBLIC_PROFILE, { userId });
  };

  const runAction = async (id, action, successMessage) => {
    if (!id || busyId) return;
    setBusyId(id);
    try {
      await action(id);
      const withoutHandled = (list) => list.filter((r) => r.id !== id);
      setIncoming(withoutHandled);
      setOutgoing(withoutHandled);
      showToast(successMessage);
    } catch (err) {
      showToast(getConnectionApiMessage(err, "Action failed."), { tone: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const tabCounts = { requests: incoming.length, sent: outgoing.length };

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-4">
      <PageHeader title="Connection Requests" icon="handshake" subtitle="" />

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-2 sm:px-3">
          <div role="tablist" aria-label="Connection requests" className="flex">
            {TABS.map((tab) => {
              const selected = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  id={`connection-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="connection-requests-panel"
                  onClick={() => selectTab(tab.id)}
                  className={`-mb-px inline-flex h-14 items-center gap-2 border-b-2 px-4 text-[15px] font-semibold transition ${
                    selected
                      ? "border-[#0a66c2] text-[#0a66c2] dark:border-blue-400 dark:text-blue-400"
                      : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                  {tabCounts[tab.id] > 0 ? (
                    <span className="text-sm tabular-nums">{tabCounts[tab.id]}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            aria-label="Refresh requests"
            title="Refresh"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <AppIcon name="refresh-cw" size="sm" className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        <div
          id="connection-requests-panel"
          role="tabpanel"
          aria-labelledby={`connection-tab-${activeTab}`}
        >
          {loading ? (
            <LoadingInline label="Loading requests…" />
          ) : error ? (
            <p className="px-5 py-10 text-center text-sm text-red-600 dark:text-red-400">{error}</p>
          ) : rows.length === 0 ? (
            <EmptyState
              text={
                isSent
                  ? "You have no sent requests waiting for a response."
                  : "No new connection requests."
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap gap-2 border-b border-slate-200 px-4 py-3 sm:px-5">
                {[["all", rows.length], ...roleCounts].map(([role, count]) => {
                  const selected = role === activeRole;
                  return (
                    <button
                      key={role}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setRoleFilter(role)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold capitalize transition ${
                        selected
                          ? "border-[#0a66c2] bg-[#0a66c2] text-white"
                          : "border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-600"
                      }`}
                    >
                      {role}
                      <span className="tabular-nums">{count}</span>
                    </button>
                  );
                })}
              </div>

              <ul className="divide-y divide-slate-200 dark:divide-slate-700">
                {visibleRows.map(({ request, peer }) => (
                  <li key={request.id}>
                    <RequestRow
                      peer={peer}
                      message={request.message}
                      createdAt={request.createdAt}
                      sent={isSent}
                      onOpen={() => openProfile(peer?.userId)}
                    >
                      {isSent ? (
                        <button
                          type="button"
                          disabled={busyId === request.id}
                          onClick={() =>
                            runAction(request.id, cancelConnectionRequest, "Request withdrawn")
                          }
                          className={TEXT_BUTTON}
                        >
                          {busyId === request.id ? "Withdrawing…" : "Withdraw"}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={busyId === request.id}
                            onClick={() =>
                              runAction(request.id, declineConnectionRequest, "Request ignored")
                            }
                            className={TEXT_BUTTON}
                          >
                            Ignore
                          </button>
                          <button
                            type="button"
                            disabled={busyId === request.id}
                            onClick={() =>
                              runAction(request.id, acceptConnectionRequest, "Connection accepted")
                            }
                            className={ACCEPT_BUTTON}
                          >
                            Accept
                          </button>
                        </>
                      )}
                    </RequestRow>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
