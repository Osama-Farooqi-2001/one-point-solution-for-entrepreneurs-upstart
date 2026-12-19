import { useState, useCallback, useMemo, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { PATH_TO_VIEW, VIEW_KEYS } from "../constants/views";
import { reportRouteFromPath } from "../constants/reportNav";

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
    if (value != null && value !== "") {
      params.set(key, String(value));
    }
  });
  const qs = params.toString();
  return qs ? `?${qs}` : "";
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
  const [viewParams, setViewParams] = useState(parsed.viewParams);

  useEffect(() => {
    const next = parseDashboardSearch(location.search);
    setCurrentView(next.view);
    setViewParams(next.viewParams);
  }, [location.search]);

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
      const search = buildDashboardSearch(viewKey, params);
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
