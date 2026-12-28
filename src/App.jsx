import React, { Suspense, lazy, useEffect, useRef } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { testBackend } from "./api/testApi";
import { fetchDashboardMe } from "./api/dashboardApi";
import {
  getProfileCompletionRoute,
  isPasswordSetupRequired,
  isProfileCompletionRequired,
  persistDashboardSession,
  resolveHomeDashboardRoute,
  setProfileCompletionRequired,
} from "./utils/authSession";
import { readProfileCompletionFlag } from "./utils/profileRequirements";

import Header from "../LandingPage Components/LandingPageConstants/Header";
import Footer from "../LandingPage Components/LandingPageConstants/Footer";

import Home from "../LandingPage Components/LandingPageMain/LandingpageHome/HomeMaster";
import About from "../LandingPage Components/LandingPageMain/LandingPageAbout/About";
import ContactUs from "../LandingPage Components/LandingPageMain/LandingPageContactUs/ContactUs";

import Login from "../CredentialsValidations/Login";
import Signup from "../CredentialsValidations/Signup";
import ForgotPassword from "../CredentialsValidations/ForgotPassword";
import ResetPassword from "../CredentialsValidations/ResetPassword";
import OtpVerification from "../CredentialsValidations/OtpVerification";
import SetupPassword from "../CredentialsValidations/SetupPassword";
import LoadingScreen from "../Constants/LoadingScreen";
import Dashboard from "../Dashboard/Dashboard";

const Marketplace = lazy(() =>
  import("../LandingPage Components/LandingPageMain/LandingPageMarketplace/Marketplace")
);
const Mentors = lazy(() =>
  import("../LandingPage Components/LandingPageMain/LandingPageMentors/FindMentors")
);

/** Paths that must never be force-redirected to the dashboard. */
const AUTH_FLOW_PATHS = new Set([
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-otp",
  "/setup-password",
  "/change-password",
]);

/** Public marketing pages — app boot always starts here; never auto-redirect off these. */
const PUBLIC_LANDING_PATHS = new Set([
  "/",
  "/about",
  "/contact",
  "/marketplace",
  "/mentors",
]);

/** One forced landing redirect per browser tab (cold open), not every reload. */
const FORCED_LANDING_SESSION_KEY = "upstart:forced-landing";

function RouteSpinner() {
  return <LoadingScreen fullScreen message="Loading Upstart…" />;
}

/** Landing/header/footer links always open the new page from the top. */
function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname, search]);

  return null;
}

/** Landing home is always `/` — never auto-send users to the dashboard from here. */
function RootEntry() {
  return <Home />;
}

/** Role home that keeps the query, so links like /dashboard?view=…&orderId=… still open. */
function homeRouteWithSearch(search) {
  const route = resolveHomeDashboardRoute();
  if (!search || route.includes("?")) return route;

  const params = new URLSearchParams(search);
  // Older Stripe sessions return to My Orders; the order page is what handles the payment.
  if (params.get("view") === "orders" && params.get("payment") && params.get("orderId")) {
    params.set("view", "order-details");
  }
  return `${route}?${params}`;
}

function ProtectedDashboard() {
  const location = useLocation();
  const token = localStorage.getItem("token");

  if (!token) return <Navigate to="/login" replace />;
  if (isPasswordSetupRequired()) {
    return <Navigate to="/setup-password" replace />;
  }

  if (location.pathname === "/dashboard" || location.pathname === "/dashboard/") {
    if (isProfileCompletionRequired()) {
      return <Navigate to={getProfileCompletionRoute()} replace />;
    }
    return <Navigate to={homeRouteWithSearch(location.search)} replace />;
  }

  // Legacy misspelling → canonical courier dashboard path.
  if (location.pathname === "/dashboard/courior") {
    return <Navigate to="/dashboard/courier" replace />;
  }

  return <Dashboard />;
}

/** /login while already authenticated → dashboard (avoids stuck login screen). */
function LoginRoute() {
  const token = localStorage.getItem("token");
  if (token && !isPasswordSetupRequired()) {
    if (isProfileCompletionRequired()) {
      return <Navigate to={getProfileCompletionRoute()} replace />;
    }
    return <Navigate to={resolveHomeDashboardRoute()} replace />;
  }
  if (token && isPasswordSetupRequired()) {
    return <Navigate to="/setup-password" replace />;
  }
  return <Login />;
}

function SetupPasswordRoute() {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/login" replace />;
  if (!isPasswordSetupRequired()) {
    return <Navigate to={resolveHomeDashboardRoute()} replace />;
  }
  return <SetupPassword />;
}

/** Legacy /profile/complete → dashboard profile settings. */
function CompleteProfileRoute() {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/login" replace />;
  if (isPasswordSetupRequired()) {
    return <Navigate to="/setup-password" replace />;
  }
  return <Navigate to={getProfileCompletionRoute()} replace />;
}

function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const bootstrapped = useRef(false);

  const isChromelessPage =
    location.pathname.startsWith("/dashboard") ||
    AUTH_FLOW_PATHS.has(location.pathname) ||
    location.pathname === "/profile/complete";

  useEffect(() => {
    testBackend()
      .then((res) => console.log("Backend Response:", res.data))
      .catch((err) => console.error("API Error:", err));
  }, []);

  // Cold tab: only force marketing home when unauthenticated.
  // Preserve deep links (/dashboard?..., shared URLs) for signed-in users.
  useEffect(() => {
    if (sessionStorage.getItem(FORCED_LANDING_SESSION_KEY)) return;
    sessionStorage.setItem(FORCED_LANDING_SESSION_KEY, "1");
    const token = localStorage.getItem("token");
    if (token) return;
    if (
      window.location.pathname !== "/" ||
      window.location.search ||
      window.location.hash
    ) {
      navigate("/", { replace: true });
    }
  }, [navigate]);

  // One-time session bootstrap — hydrate role/flags only; never yank users off marketing home.
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token || bootstrapped.current) return;
    bootstrapped.current = true;

    if (isPasswordSetupRequired()) {
      if (
        !PUBLIC_LANDING_PATHS.has(location.pathname) &&
        location.pathname !== "/setup-password" &&
        location.pathname !== "/change-password"
      ) {
        navigate("/setup-password", { replace: true });
      }
      return;
    }

    fetchDashboardMe()
      .then((dashboard) => {
        const completionRequired = readProfileCompletionFlag(dashboard);
        persistDashboardSession({
          role: dashboard.role,
          isSuperAdmin: dashboard.isSuperAdmin,
          dashboardRoute: dashboard.dashboardRoute,
          redirectTo: dashboard.redirectTo,
          requiresProfileCompletion: completionRequired,
        });

        if (PUBLIC_LANDING_PATHS.has(window.location.pathname)) {
          if (completionRequired) setProfileCompletionRequired(true);
          return;
        }

        if (dashboard.requiresPasswordChange) {
          localStorage.setItem("requiresPasswordChange", "true");
          navigate("/setup-password", { replace: true });
          return;
        }

        if (completionRequired) {
          setProfileCompletionRequired(true);
          const params = new URLSearchParams(window.location.search);
          const view = params.get("view");
          const onProfileEdit =
            view === "profile" || view === "profile-settings";
          if (!onProfileEdit) {
            navigate(getProfileCompletionRoute(), { replace: true });
          }
        }
      })
      .catch(() => {
        /* keep cached dashboard route */
      });
  }, [location.pathname, navigate]);

  // Ongoing gate: incomplete profile cannot use protected app areas (landing home stays open).
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token || isPasswordSetupRequired() || !isProfileCompletionRequired()) return;
    if (AUTH_FLOW_PATHS.has(location.pathname)) return;
    if (PUBLIC_LANDING_PATHS.has(location.pathname)) return;
    if (location.pathname === "/profile/complete") return;
    const view = new URLSearchParams(location.search).get("view");
    const onProfileEdit =
      location.pathname.startsWith("/dashboard") &&
      (view === "profile" || view === "profile-settings");
    if (onProfileEdit) return;
    navigate(getProfileCompletionRoute(), { replace: true });
  }, [location.pathname, location.search, navigate]);

  return (
    <>
      <ScrollToTop />
      {!isChromelessPage && <Header />}

      <main className="min-h-screen">
        <Suspense fallback={<RouteSpinner />}>
          <Routes>
            <Route path="/" element={<RootEntry />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/mentors" element={<Mentors />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<ContactUs />} />

            <Route path="/login" element={<LoginRoute />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/verify-otp" element={<OtpVerification />} />
            <Route path="/setup-password" element={<SetupPasswordRoute />} />
            <Route path="/change-password" element={<SetupPasswordRoute />} />
            <Route path="/profile/complete" element={<CompleteProfileRoute />} />

            <Route path="/dashboard/*" element={<ProtectedDashboard />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>

      {!isChromelessPage && <Footer />}
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;
