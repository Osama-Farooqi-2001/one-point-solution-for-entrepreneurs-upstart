import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { fetchCurrentUser } from "../../src/api/authApi";
import { createPermissionChecker } from "../utils/rbac";
import { isPasswordSetupRequired } from "../../src/utils/authSession";
import { normalizeRole } from "../constants/roles";
import { resolveMediaUrl } from "../../src/utils/profileUtils";

export const PROFILE_IMAGE_UPDATED_EVENT = "upstart:profile-image-updated";
const PROFILE_IMAGE_STORAGE_KEY = "profileImageUrl";

function readStoredProfileImage() {
  try {
    return resolveMediaUrl(localStorage.getItem(PROFILE_IMAGE_STORAGE_KEY) || "") || "";
  } catch {
    return "";
  }
}

function persistProfileImage(url) {
  const resolved = resolveMediaUrl(url || "") || "";
  try {
    if (resolved) localStorage.setItem(PROFILE_IMAGE_STORAGE_KEY, resolved);
    else localStorage.removeItem(PROFILE_IMAGE_STORAGE_KEY);
  } catch {
    // ignore
  }
  return resolved;
}

/** Call after avatar upload so the sidebar updates without a full reload. */
export function notifyProfileImageUpdated(url) {
  const resolved = persistProfileImage(url);
  try {
    window.dispatchEvent(
      new CustomEvent(PROFILE_IMAGE_UPDATED_EVENT, { detail: { profileImageUrl: resolved } })
    );
  } catch {
    // ignore
  }
  return resolved;
}

function readStoredAuth() {
  return {
    role: normalizeRole(localStorage.getItem("role") ?? "user"),
    username: String(localStorage.getItem("username") ?? "User").replace(/"/g, "").trim() || "User",
    isSuperAdmin: localStorage.getItem("isSuperAdmin") === "true",
    profileImageUrl: readStoredProfileImage(),
    email: String(localStorage.getItem("email") ?? "").replace(/"/g, "").trim(),
  };
}

export function useDashboardAuth() {
  const navigate = useNavigate();
  const [token] = useState(() => localStorage.getItem("token"));
  const initial = useMemo(() => readStoredAuth(), []);
  const [role, setRole] = useState(initial.role);
  const [username, setUsername] = useState(initial.username);
  const [isSuperAdmin, setIsSuperAdmin] = useState(initial.isSuperAdmin);
  const [profileImageUrl, setProfileImageUrl] = useState(initial.profileImageUrl);
  const [email, setEmail] = useState(initial.email);
  // Hydrated from localStorage — no blank "..." wait before painting nav/home.
  const [roleLoading, setRoleLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }

    if (isPasswordSetupRequired()) {
      navigate("/setup-password", { replace: true });
      return;
    }

    let cancelled = false;

    fetchCurrentUser()
      .then((data) => {
        if (cancelled) return;

        const cleanRole = normalizeRole(data.role ?? "User");
        const cleanUsername = String(data.username ?? "User").trim() || "User";
        const superAdmin = Boolean(data.isSuperAdmin);
        const nextImage = persistProfileImage(
          data.profileImageUrl ?? data.avatarUrl ?? data.ProfileImageUrl ?? data.AvatarUrl ?? ""
        );

        setRole(cleanRole);
        setUsername(cleanUsername);
        setIsSuperAdmin(superAdmin);
        setProfileImageUrl(nextImage);
        const nextEmail = String(data.email ?? data.Email ?? localStorage.getItem("email") ?? "")
          .trim()
          .toLowerCase();
        setEmail(nextEmail);
        if (nextEmail) localStorage.setItem("email", nextEmail);

        localStorage.setItem("role", cleanRole);
        localStorage.setItem("username", cleanUsername);
        localStorage.setItem("isSuperAdmin", String(superAdmin));
        const nextUserId = data.userId ?? data.id ?? data.UserId;
        if (nextUserId != null && String(nextUserId).trim()) {
          localStorage.setItem("userId", String(nextUserId));
        }
      })
      .catch((err) => {
        if (cancelled) return;

        if (err.response?.status === 401) {
          localStorage.clear();
          navigate("/login");
          return;
        }

        console.error("/api/roles/me failed:", err);
        const fallback = readStoredAuth();
        setRole(fallback.role);
        setUsername(fallback.username);
        setIsSuperAdmin(fallback.isSuperAdmin);
        setProfileImageUrl(fallback.profileImageUrl);
        setEmail(fallback.email);
      })
      .finally(() => {
        if (!cancelled) setRoleLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, navigate]);

  useEffect(() => {
    const onImageUpdated = (event) => {
      const next = resolveMediaUrl(event?.detail?.profileImageUrl || "") || readStoredProfileImage();
      setProfileImageUrl(next);
    };
    window.addEventListener(PROFILE_IMAGE_UPDATED_EVENT, onImageUpdated);
    return () => window.removeEventListener(PROFILE_IMAGE_UPDATED_EVENT, onImageUpdated);
  }, []);

  const auth = useMemo(
    () => ({ token, role, username, email, isSuperAdmin, roleLoading, profileImageUrl }),
    [token, role, username, email, isSuperAdmin, roleLoading, profileImageUrl]
  );

  const rbac = useMemo(() => createPermissionChecker(auth), [auth]);

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  return { ...auth, ...rbac, handleLogout };
}
