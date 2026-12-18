import React, { useState, useEffect } from "react";
import PageHeader from "../../components/common/PageHeader";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import { fetchBookingReport } from "../../../src/api/adminApi";
import { getApiErrorMessage } from "../../../src/api/authApi";

export default function MentorReportsView() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const to = new Date().toISOString().slice(0, 10);
    const from = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    fetchBookingReport(from, to)
      .then(setReport)
      .catch((err) => setError(getApiErrorMessage(err, "Unable to load booking report.")))
      .finally(() => setLoading(false));
  }, []);

  const items = report?.items ?? [];

  return (
    <>
      <PageHeader title="Mentor / Booking Reports" icon="trending-up" subtitle="" />
      {loading && <LoadingInline label="Loading report…" />}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {report && (
        <>
          <p className="text-sm text-slate-600 mb-4">Total bookings in range: {report.count ?? items.length}</p>
          <div className="table-scroll overflow-hidden rounded-xl bg-white shadow-md">
            <table className="w-full min-w-[20rem]">
              <thead className="data-grid-head border-b">
                <tr>
                  <th className="px-3 py-3 text-left text-sm font-semibold sm:px-6 sm:py-4">Status</th>
                  <th className="px-3 py-3 text-left text-sm font-semibold sm:px-6 sm:py-4">Count</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row, i) => (
                  <tr key={i} className="data-grid-row border-b">
                    <td className="px-3 py-3 text-sm capitalize sm:px-6 sm:py-4">{row.status ?? "—"}</td>
                    <td className="px-3 py-3 text-sm font-semibold sm:px-6 sm:py-4">{row.totalBookings ?? row.count ?? "—"}</td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={2} className="px-3 py-8 text-center text-slate-500 sm:px-6">No booking data in range.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
