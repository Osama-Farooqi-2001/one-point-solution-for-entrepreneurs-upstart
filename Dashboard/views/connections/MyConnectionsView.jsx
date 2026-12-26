import React, { useCallback, useEffect, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import AppIcon from "../../../src/components/ui/AppIcon";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import { useToast } from "../../../src/components/ui/ToastProvider";
import { useDashboardNavigationContext } from "../../context/DashboardNavigationContext";
import { VIEW_KEYS } from "../../constants/views";
import { fetchConnectedUsers, getConnectionApiMessage } from "../../../src/api/connectionsApi";
import {
  ConnectionRow,
  EmptyState,
  peerDisplayName,
} from "../../components/connections/ConnectionListParts";

/**
 * Established connections only — people you are already linked with.
 */
export default function MyConnectionsView() {
  const { showToast } = useToast();
  const { navigateToView } = useDashboardNavigationContext();
  const [connected, setConnected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const peers = await fetchConnectedUsers();
      setConnected(Array.isArray(peers) ? peers : []);
    } catch (err) {
      setConnected([]);
      setError(getConnectionApiMessage(err, "Unable to load connections."));
      showToast({
        title: "Unable to load connections",
        description: getConnectionApiMessage(err, "Please refresh and try again."),
        tone: "error",
      });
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

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-4">
      <PageHeader title="My Connections" icon="handshake" subtitle="" />

      {loading ? (
        <LoadingInline label="Loading connections…" />
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : connected.length === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-dashed border-slate-200 bg-white shadow-sm">
          <EmptyState
            text="You don’t have any connections yet. Browse Discover and send a request."
            action={
              <button
                type="button"
                onClick={() => navigateToView?.(VIEW_KEYS.DISCOVER)}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0a66c2] px-5 text-sm font-semibold text-white transition hover:bg-[#004182]"
              >
                <AppIcon name="search" size="sm" className="!h-3.5 !w-3.5" />
                Open Discover
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-3 sm:px-5">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Your network</p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {connected.length} connection{connected.length === 1 ? "" : "s"}
                </p>
              </div>
              <button
                type="button"
                onClick={load}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:border-[#0a66c2]/40 hover:text-[#0a66c2]"
              >
                <AppIcon name="refresh-cw" size="sm" className="!h-3.5 !w-3.5" />
                Refresh
              </button>
            </div>

            <ul className="divide-y divide-slate-100 dark:divide-slate-700">
              {connected.map((peer) => {
                const label = peerDisplayName(peer);
                return (
                  <li key={peer.userId ?? peer.connectionId} className="data-grid-row">
                    <ConnectionRow peer={peer} onOpen={() => openProfile(peer.userId)}>
                      <button
                        type="button"
                        onClick={() => openProfile(peer.userId)}
                        className="inline-flex h-9 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-700 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600"
                      >
                        View profile
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          navigateToView?.(VIEW_KEYS.MESSAGES, {
                            userId: peer.userId,
                            name: label,
                          })
                        }
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#0a66c2] px-3.5 text-xs font-semibold text-white transition hover:bg-[#004182]"
                      >
                        <AppIcon name="message-square" size="sm" className="!h-3.5 !w-3.5" />
                        Message
                      </button>
                    </ConnectionRow>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
