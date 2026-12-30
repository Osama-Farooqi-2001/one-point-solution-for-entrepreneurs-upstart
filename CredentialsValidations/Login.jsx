import React, { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { loginUser, getAuthFlowErrorMessage } from "../src/api/authApi";
import { fetchDashboardMe } from "../src/api/dashboardApi";
import AuthPageShell from "../src/components/ui/AuthPageShell";
import GoogleSignInButton from "../src/components/auth/GoogleSignInButton";
import { useAuthExit } from "../src/hooks/useAuthExit";
import { authLinkState } from "../src/utils/authReturn";
import {
  applyLoginSession,
  clearAuthSession,
  getPostAuthRoute,
  isPasswordSetupRequired,
  persistDashboardSession,
  resolveHomeDashboardRoute,
  setPendingCurrentPassword,
} from "../src/utils/authSession";
import { readProfileCompletionFlag } from "../src/utils/profileRequirements";

const inputClass =
  "w-full px-4 py-3 bg-slate-50 text-gray-900 placeholder-gray-400 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 focus:bg-white transition duration-200";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const exitAuth = useAuthExit();

  const [formData, setFormData] = useState({
    username: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [infoMessage] = useState(() => location.state?.message || "");

  // Already signed in → go straight to the role dashboard (don't sit on login).
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;
    if (isPasswordSetupRequired()) {
      navigate("/setup-password", { replace: true });
      return;
    }
    navigate(getPostAuthRoute({}) || resolveHomeDashboardRoute(), { replace: true });
  }, [navigate]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const data = await loginUser({
        username: formData.username,
        password: formData.password,
      });

      clearAuthSession();

      const requiresPasswordChange = Boolean(data.requiresPasswordChange);

      // Keep temp password in memory only so Setup Password can call change-password
      // without putting secrets in the URL or localStorage.
      if (requiresPasswordChange) {
        setPendingCurrentPassword(formData.password);
      }

      const session = applyLoginSession(data);

      if (requiresPasswordChange) {
        navigate("/setup-password", { replace: true });
        return;
      }

      // Password OK — honor backend profile-completion gate before dashboard.
      navigate(getPostAuthRoute({ ...data, ...session }), { replace: true });

      // Background reconcile flags from /dashboard/me (authoritative).
      fetchDashboardMe()
        .then((dashboard) => {
          const next = persistDashboardSession({
            role: dashboard.role ?? session.role,
            isSuperAdmin: dashboard.isSuperAdmin ?? data.isSuperAdmin,
            dashboardRoute: dashboard.dashboardRoute,
            username: dashboard.username ?? data.username ?? formData.username,
            redirectTo: dashboard.redirectTo,
            requiresProfileCompletion: readProfileCompletionFlag(dashboard),
          });

          const target = getPostAuthRoute({
            ...dashboard,
            ...next,
            requiresProfileCompletion: next.requiresProfileCompletion,
            profileCompletionRequired: next.requiresProfileCompletion,
          });
          const current = `${window.location.pathname}${window.location.search}`;
          if (target && current !== target) {
            navigate(target, { replace: true });
          }
        })
        .catch(() => {
          /* keep login-payload route */
        });
    } catch (err) {
      setError(getAuthFlowErrorMessage(err, "Login failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPageShell onClose={exitAuth}>
      <div className="flex justify-center mb-6">
        <img
          src="/images/upstart-logo.png"
          alt="Upstart"
          className="h-16 sm:h-20 w-auto object-contain"
        />
      </div>

      <div className="text-center mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-blue-950 tracking-tight">
          Welcome back
        </h1>
        <p className="text-gray-500 text-sm mt-2">Sign in to continue</p>
      </div>

      {infoMessage && (
        <div className="mb-5 flex gap-3 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm">
          <p>{infoMessage}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label
            htmlFor="username"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
          >
            User ID
          </label>
          <input id="username" type="text" name="username" required autoComplete="username" value={formData.username} onChange={handleChange} placeholder="Enter your user ID" className={inputClass}/>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              state={authLinkState(location)}
              className="text-xs font-medium text-blue-600 hover:text-blue-500 hover:underline transition"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input id="password" type={showPassword ? "text" : "password"} name="password" required autoComplete="current-password" value={formData.password} onChange={handleChange} placeholder="Enter your password" className={`${inputClass} pr-16`} />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-blue-600 transition text-xs font-semibold"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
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
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <GoogleSignInButton />

      <div className="mt-8 text-center border-t border-gray-100 pt-6">
        <p className="text-sm text-gray-500">
          Don&apos;t have an account?{" "}
          <Link
            to="/signup"
            state={authLinkState(location)}
            className="font-semibold text-blue-600 hover:text-blue-500 hover:underline transition"
          >
            Create one
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
