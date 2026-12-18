import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import TablePagination from "../../components/common/TablePagination";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import AppIcon from "../../../src/components/ui/AppIcon";
import VerificationStatusBadge from "../../../src/components/ui/VerificationStatusBadge";
import { fetchNonVerifiedUsers } from "../../../src/api/verificationApi";
import { getApiErrorMessage } from "../../../src/api/authApi";
import { VERIFICATION_STATUS } from "../../../src/utils/verificationStatus";
import { VIEW_KEYS } from "../../constants/views";

const PAGE_SIZE = 10;

function roleLabel(role) {
  const value = String(role || "—").trim();
  if (!value) return "—";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function NonVerifiedView({ navigateToView }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  const load = () => {
    setLoading(true);
    setError("");
    fetchNonVerifiedUsers()
      .then(setUsers)
      .catch((err) => {
        setUsers([]);
        setError(getApiErrorMessage(err, "Unable to load unverified users."));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const totalPages = Math.max(1, Math.ceil(users.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const pageUsers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return users.slice(start, start + PAGE_SIZE);
  }, [users, safePage]);

  const openProfile = (user) => {
    const userId = user.userId ?? user.id;
    if (!userId) return;
    navigateToView?.(VIEW_KEYS.ADMIN_USER_PROFILE, { userId: String(userId) });
  };

  return (
    <>
      <PageHeader title="Unverified Users" icon="shield-check" subtitle="" />

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button type="button" onClick={load} className="ml-3 font-semibold underline">
            Retry
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex justify-end border-b border-slate-200 px-4 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <AppIcon name="refresh-cw" size="xs" />
            Refresh
          </button>
        </div>

        {loading ? (
          <LoadingInline label="Loading users…" />
        ) : (
          <>
            <div className="table-scroll">
              <table className="w-full min-w-[40rem] border-collapse text-left">
                <thead>
                  <tr className="data-grid-head border-b border-slate-200">
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
                      User
                    </th>
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
                      Email
                    </th>
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
                      Role
                    </th>
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
                      Profile
                    </th>
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageUsers.map((user) => {
                    const key = user.userId ?? user.id ?? user.username ?? user.email;
                    const name = user.username ?? user.userName ?? "Unknown user";
                    const email = user.email ?? user.Email ?? "—";
                    const profileComplete = Boolean(user.isProfileComplete);

                    return (
                      <tr key={key} className="data-grid-row">
                        <td className="px-4 py-3.5 sm:px-5">
                          <button
                            type="button"
                            onClick={() => openProfile(user)}
                            className="truncate text-left text-sm font-semibold text-[#0a66c2] underline-offset-2 hover:underline"
                          >
                            {name}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-sm text-slate-700 sm:px-5">
                          <span className="break-all">{email}</span>
                        </td>
                        <td className="px-4 py-3.5 text-sm capitalize text-slate-700 sm:px-5">
                          {roleLabel(user.role)}
                        </td>
                        <td className="px-4 py-3.5 sm:px-5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                              profileComplete
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                profileComplete ? "bg-emerald-500" : "bg-amber-500"
                              }`}
                              aria-hidden="true"
                            />
                            {profileComplete ? "Complete" : "Incomplete"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 sm:px-5">
                          <VerificationStatusBadge
                            user={user}
                            status={VERIFICATION_STATUS.UNVERIFIED}
                          />
                        </td>
                      </tr>
                    );
                  })}

                  {users.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-14 text-center">
                        <p className="text-sm font-semibold text-slate-800">
                          No unverified users found
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          Everyone currently has a verified or rejected status.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <TablePagination
              page={safePage}
              totalPages={totalPages}
              totalItems={users.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="users"
            />
          </>
        )}
      </div>
    </>
  );
}
