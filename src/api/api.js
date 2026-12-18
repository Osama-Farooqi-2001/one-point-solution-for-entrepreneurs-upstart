import axios from "axios";

/**
 * Prefer same-origin /api in the browser so HTTPS Vercel can proxy to MonsterASP.
 * Direct http:// API URLs from an https:// page are blocked as mixed content.
 */
function resolveApiRoot() {
  const configured = import.meta.env.VITE_API_URL
    ? String(import.meta.env.VITE_API_URL).replace(/\/$/, "")
    : "";
  if (!configured) return "/api";

  const isBrowser = typeof window !== "undefined";
  const pageIsHttps = isBrowser && window.location.protocol === "https:";
  const apiIsHttp = /^http:\/\//i.test(configured);
  if (pageIsHttps && apiIsHttp) {
    return "/api";
  }

  return `${configured}/api`;
}

const API = axios.create({
  baseURL: resolveApiRoot(),
  headers: {
    "Content-Type": "application/json",
  },
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // FormData must use multipart boundary set by the browser.
  // Clearing the instance default "application/json" is required or ASP.NET
  // never binds IFormFile and profile-picture uploads fail.
  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    if (typeof config.headers?.delete === "function") {
      config.headers.delete("Content-Type");
    } else if (config.headers) {
      delete config.headers["Content-Type"];
      delete config.headers["content-type"];
    }
  }

  return config;
});

// Global gates from API error payloads — no hard redirect loops.
API.interceptors.response.use(
  (response) => response,
  (error) => {
    const data = error?.response?.data;
    const status = error?.response?.status;

    if (status === 403 && data?.requiresPasswordChange) {
      localStorage.setItem("requiresPasswordChange", "true");
      localStorage.setItem("authMode", "PASSWORD_SETUP_REQUIRED");
      if (
        typeof window !== "undefined" &&
        window.location.pathname !== "/setup-password" &&
        window.location.pathname !== "/change-password"
      ) {
        window.location.assign("/setup-password");
      }
      return Promise.reject(error);
    }

    if (
      status === 403 &&
      (data?.requiresProfileCompletion || data?.profileCompletionRequired)
    ) {
      // Do not force-lock when already on the completion screen — avoids
      // fighting Save & Continue after a successful profile save.
      const path = typeof window !== "undefined" ? window.location.pathname : "";
      const search = typeof window !== "undefined" ? window.location.search : "";
      const onCompletionScreen =
        path === "/profile/complete" ||
        (path.startsWith("/dashboard") &&
          (search.includes("view=profile-settings") ||
            search.includes("view=profile") ||
            search.includes("complete=1")));
      if (!onCompletionScreen) {
        localStorage.setItem("requiresProfileCompletion", "true");
      }
    }

    return Promise.reject(error);
  }
);

export default API;
