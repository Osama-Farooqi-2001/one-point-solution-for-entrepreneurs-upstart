import { useState, useCallback, useMemo, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { PATH_TO_VIEW, VIEW_KEYS } from "../constants/views";
import { reportRouteFromPath } from "../constants/reportNav";

/** Never put these identifiers in the browser address bar. */
const SENSITIVE_PARAM_KEYS = new Set(["userId"]);
const PRIVATE_PARAMS_STORAGE_KEY = "dashboardPrivateViewParams";

function parseDashboardSearch(search) {
  const params = new URLSearchParams(search);
  const view = params.get("view") || VIEW_KEYS.DASHBOARD;
  const viewParams = {};
  params.forEach((value, key) => {
    if (key !== "view") viewParams[key] = value;
  });
  return { view, viewParams };
}

function buildDashboardSearch(viewKey, viewParams = {}) {
  const params = new URLSearchParams();
  if (viewKey && viewKey !== VIEW_KEYS.DASHBOARD) {
    params.set("view", viewKey);
  }
  Object.entries(viewParams).forEach(([key, value]) => {
    if (SENSITIVE_PARAM_KEYS.has(key)) return;
    if (value != null && value !== "") {
      params.set(key, String(value));
    }
  });
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function readPrivateParamsStore() {
  try {
    const raw = sessionStorage.getItem(PRIVATE_PARAMS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function savePrivateParamsForView(viewKey, params = {}) {
  const store = readPrivateParamsStore();
  const privateOnly = {};
  const publicOnly = {};

  Object.entries(params || {}).forEach(([key, value]) => {
    if (value == null || value === "") return;
    if (SENSITIVE_PARAM_KEYS.has(key)) {
      privateOnly[key] = String(value);
    } else {
      publicOnly[key] = value;
    }
  });

  if (Object.keys(privateOnly).length > 0) {
    store[viewKey] = privateOnly;
  } else {
    delete store[viewKey];
  }

  try {
    sessionStorage.setItem(PRIVATE_PARAMS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* ignore quota / private mode */
  }

  return publicOnly;
}

function getPrivateParamsForView(viewKey) {
  const store = readPrivateParamsStore();
  const value = store?.[viewKey];
  return value && typeof value === "object" ? value : {};
}

function splitSensitiveParams(viewParams = {}) {
  const sensitive = {};
  const publicParams = {};
  Object.entries(viewParams).forEach(([key, value]) => {
    if (SENSITIVE_PARAM_KEYS.has(key)) sensitive[key] = value;
    else publicParams[key] = value;
  });
  return { sensitive, publicParams };
}

const OPEN_SECTION_KEY = "dashboardOpenSection";

export function useDashboardNavigation() {
  const navigate = useNavigate();
  const location = useLocation();
  // Persist the expanded sidebar section so it survives re-renders and any
  // route remount (e.g. moving between /dashboard and /dashboard/admin).
  const [openSection, setOpenSection] = useState(
    () => sessionStorage.getItem(OPEN_SECTION_KEY) || null
  );

  const parsed = parseDashboardSearch(location.search);
  const [currentView, setCurrentView] = useState(parsed.view);
  const [viewParams, setViewParams] = useState(() => ({
    ...getPrivateParamsForView(parsed.view),
    ...splitSensitiveParams(parsed.viewParams).publicParams,
  }));

  useEffect(() => {
    const next = parseDashboardSearch(location.search);
    const { sensitive, publicParams } = splitSensitiveParams(next.viewParams);

    // Legacy / shared links: move userId out of the URL immediately.
    if (Object.keys(sensitive).length > 0) {
      savePrivateParamsForView(next.view, { ...getPrivateParamsForView(next.view), ...sensitive });
      const pathname = location.pathname.startsWith("/dashboard")
        ? location.pathname
        : "/dashboard";
      navigate(
        { pathname, search: buildDashboardSearch(next.view, publicParams) },
        { replace: true }
      );
      return;
    }

    setCurrentView(next.view);
    setViewParams({
      ...getPrivateParamsForView(next.view),
      ...publicParams,
    });
  }, [location.search, location.pathname, navigate]);

  const toggleSection = useCallback((label) => {
    setOpenSection((prev) => {
      const next = prev === label ? null : label;
      if (next) sessionStorage.setItem(OPEN_SECTION_KEY, next);
      else sessionStorage.removeItem(OPEN_SECTION_KEY);
      return next;
    });
  }, []);

  const navigateToView = useCallback(
    (viewKey, params = {}) => {
      const publicParams = savePrivateParamsForView(viewKey, params);
      const search = buildDashboardSearch(viewKey, publicParams);
      // Stay on the current dashboard route (e.g. /dashboard/admin) so the
      // matched route — and therefore the Dashboard component — does not remount.
      const pathname = location.pathname.startsWith("/dashboard")
        ? location.pathname
        : "/dashboard";
      navigate({ pathname, search });
    },
    [navigate, location.pathname]
  );

  const handleNavigate = useCallback(
    (path) => {
      const reportRoute = reportRouteFromPath(path);
      if (reportRoute?.key) {
        navigateToView(VIEW_KEYS.REPORTS, {
          report: reportRoute.key,
          group: reportRoute.group,
        });
        return;
      }
      const viewKey = PATH_TO_VIEW[path] || VIEW_KEYS.DASHBOARD;
      navigateToView(viewKey);
    },
    [navigateToView]
  );

  const handleGoBack = useCallback(() => {
    navigate(-1);
  }, [navigate]);

  const navigationValue = useMemo(
    () => ({
      openSection,
      currentView,
      viewParams,
      canGoBack: true,
      toggleSection,
      handleNavigate,
      handleGoBack,
      navigateToView,
      setCurrentView,
      setViewParams,
    }),
    [
      openSection,
      currentView,
      viewParams,
      toggleSection,
      handleNavigate,
      handleGoBack,
      navigateToView,
    ]
  );

  return navigationValue;
}
