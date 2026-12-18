import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { requestPasswordReset, getAuthFlowErrorMessage } from "../src/api/authApi";
import AuthPageShell from "../src/components/ui/AuthPageShell";
import AppIcon from "../src/components/ui/AppIcon";
import LoadingScreen from "../Constants/LoadingScreen";
import { useAuthExit } from "../src/hooks/useAuthExit";
import { authLinkState } from "../src/utils/authReturn";

const inputClass =
  "w-full px-4 py-3 bg-slate-50 text-gray-900 placeholder-gray-400 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 focus:bg-white transition duration-200";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const exitAuth = useAuthExit();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const trimmedEmail = email.trim();

    try {
      const result = await requestPasswordReset(trimmedEmail);
      if (result?.otpSent === false || result?.success === false) {
        throw Object.assign(new Error(result?.message || "Email delivery failed."), {
          response: { data: result },
        });
      }

      const params = new URLSearchParams({
        email: result?.email || trimmedEmail,
        purpose: "reset-password",
      });
      if (result?.sessionId) params.set("sessionId", result.sessionId);

      navigate(`/verify-otp?${params.toString()}`, {
        replace: true,
        state: { ...authLinkState(location), otpIssuedAt: Date.now() },
      });
    } catch (err) {
      setError(
        getAuthFlowErrorMessage(
          err,
          "Could not send a verification code. Check your email and try again."
        )
      );
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <LoadingScreen
        fullScreen
        message="Sending verification code…"
      />
    );
  }

  return (
    <AuthPageShell onClose={exitAuth}>
      <div className="flex justify-center mb-6">
        <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/20">
          <AppIcon name="lock" size="md" className="text-white" />
        </div>
      </div>

      <div className="text-center mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-blue-950 tracking-tight">
          Reset your password
        </h1>
        <p className="text-gray-500 text-sm mt-2 max-w-sm mx-auto leading-relaxed">
          Enter your registered email.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label
            htmlFor="email"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
          >
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            placeholder="Your Email Address"
            className={inputClass}
          />
        </div>

        {error && (
          <div className="flex gap-3 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
            <span className="shrink-0">!</span>
            <p>{error}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold py-3 px-4 rounded-xl transition shadow-md"
        >
          Send verification code
        </button>
      </form>

      <div className="mt-7 pt-1">
        <Link
          to="/login"
          state={authLinkState(location)}
          className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:ring-offset-2"
        >
          Back to sign in
        </Link>
      </div>
    </AuthPageShell>
  );
}
