import React, { useState } from "react";
import { createPortal } from "react-dom";

const inputClass =
  "w-full px-4 py-3 bg-slate-50 text-gray-900 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition duration-200";

const labelClass =
  "block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5 pl-1";

/** Second step for a new Google user: what Google can't tell us. */
export default function RolePickerModal({
  email,
  firstName,
  roles,
  loading,
  error,
  onSubmit,
  onCancel,
}) {
  const [role, setRole] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({ role, dateOfBirth });
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="role-picker-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 sm:p-8 shadow-xl"
      >
        <h2 id="role-picker-title" className="text-xl font-bold text-blue-950">
          Almost there, {firstName}
        </h2>
        <p className="mt-1 mb-6 text-sm text-gray-500 break-words">
          Creating your account for {email}.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="google-role" className={labelClass}>
              I am joining as
            </label>
            <select
              id="google-role"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className={inputClass}
            >
              <option value="" disabled>
                Select a role
              </option>
              {roles.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="google-dob" className={labelClass}>
              Date of birth
            </label>
            <input
              id="google-dob"
              type="date"
              required
              min="1900-01-01"
              max={new Date().toISOString().slice(0, 10)}
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className={inputClass}
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="flex-1 border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-60 text-sm font-semibold py-3 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold py-3 rounded-xl transition shadow-md"
            >
              {loading ? "Creating..." : "Create account"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
