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
import {
  EmptyRow,
  GridToolbar,
  RoleChip,
  StatTiles,
  UserCell,
} from "../../components/verification/VerificationGridParts";
import {
  CELL,
  HEAD_CELL,
  ACTION_BUTTON,
  matchesSearch,
} from "../../components/verification/verificationGridUtils";

const PAGE_SIZE = 10;

export default function NonVerifiedView({ navigateToView }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [profile, setProfile] = useState("all");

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

  const completeCount = users.filter((u) => u.isProfileComplete).length;

  const filtered = useMemo(
    () =>
      users.filter(
        (u) =>
          (profile === "all" || Boolean(u.isProfileComplete) === (profile === "complete")) &&
          matchesSearch(u, search)
      ),
    [users, profile, search]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const pageUsers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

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

      <StatTiles
        value={profile}
        onChange={(key) => {
          setProfile(key);
          setPage(1);
        }}
        tiles={[
          { key: "all", label: "All unverified", icon: "users", count: users.length },
          { key: "complete", label: "Profile complete", icon: "circle-check", count: completeCount },
          { key: "incomplete", label: "Profile incomplete", icon: "clock", count: users.length - completeCount },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <GridToolbar
          title="Users awaiting verification"
          shown={filtered.length}
          total={users.length}
          search={search}
          onSearch={(value) => {
            setSearch(value);
            setPage(1);
          }}
          onRefresh={load}
          refreshing={loading}
        />

        {loading ? (
          <LoadingInline label="Loading users…" />
        ) : (
          <>
            <div className="table-scroll">
              <table className="w-full min-w-[40rem] border-collapse text-left">
                <thead>
                  <tr className="data-grid-head border-b border-slate-200">
                    <th className={`${HEAD_CELL}`}>User</th>
                    <th className={`${HEAD_CELL}`}>Role</th>
                    <th className={`${HEAD_CELL}`}>Profile</th>
                    <th className={`${HEAD_CELL}`}>Status</th>
                    <th className={`${HEAD_CELL} text-right`}>Actions</th>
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
                        <td className={CELL}>
                          <UserCell name={name} email={email} onOpen={() => openProfile(user)} />
                        </td>
                        <td className={CELL}>
                          <RoleChip role={user.role} />
                        </td>
                        <td className={CELL}>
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
                        <td className={CELL}>
                          <VerificationStatusBadge
                            user={user}
                            status={VERIFICATION_STATUS.UNVERIFIED}
                          />
                        </td>
                        <td className={`${CELL} text-right`}>
                          <button type="button" onClick={() => openProfile(user)} className={ACTION_BUTTON}>
                            <AppIcon name="user" size="xs" />
                            View profile
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {filtered.length === 0 && (
                    <EmptyRow
                      colSpan={5}
                      icon="shield-check"
                      title={users.length ? "No matching users" : "No unverified users found"}
                      hint={
                        users.length
                          ? "Try a different search or filter."
                          : "Everyone currently has a verified or rejected status."
                      }
                    />
                  )}
                </tbody>
              </table>
            </div>

            <TablePagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filtered.length}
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
