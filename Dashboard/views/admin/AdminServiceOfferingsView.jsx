import React, { useEffect, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import ConfirmDialog from "../../../src/components/ui/ConfirmDialog";
import { archiveService, fetchAdminServices } from "../../../src/api/servicesApi";

export default function AdminServiceOfferingsView() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setItems(await fetchAdminServices());
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load offerings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function confirmArchive() {
    if (!pendingId) return;
    setBusy(true);
    try {
      await archiveService(pendingId);
      setPendingId(null);
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Archive failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Service offerings"
        icon="package"
        subtitle="Review and archive mentor, marketing, and courier packages."
      />
      {error ? (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading…</div>
        ) : items.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No offerings found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-left">Title</th>
                  <th className="px-4 py-3 text-left">Owner</th>
                  <th className="px-4 py-3 text-left">Role</th>
                  <th className="px-4 py-3 text-left">Price</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{item.title}</td>
                    <td className="px-4 py-3">{item.ownerName}</td>
                    <td className="px-4 py-3 capitalize">{item.role}</td>
                    <td className="px-4 py-3">PKR {Number(item.price).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      {item.isActive && !item.savedAsDraft
                        ? "Active"
                        : item.isActive
                          ? "Draft"
                          : "Archived"}
                    </td>
                    <td className="px-4 py-3">
                      {item.isActive ? (
                        <button
                          type="button"
                          onClick={() => setPendingId(item.id)}
                          className="font-semibold text-rose-600 hover:underline"
                        >
                          Archive
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={pendingId != null}
        title="Archive offering?"
        message="This hides the package from search and public profiles. It does not hard-delete the row."
        confirmLabel="Archive"
        tone="danger"
        busy={busy}
        onCancel={() => setPendingId(null)}
        onConfirm={confirmArchive}
      />
    </div>
  );
}
