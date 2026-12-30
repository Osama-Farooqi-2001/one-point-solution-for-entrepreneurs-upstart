import API from "./api";
import { getSignupRoles, normalizeRoles } from "./roleUtils";

const ROLE_ENDPOINTS = ["/roles", "/auth/roles"];

/** Extract a readable message from ASP.NET error responses. */
export function getApiErrorMessage(err, fallback = "Request failed.") {
  const data = err?.response?.data;
  if (!data) return err?.message || fallback;
  if (typeof data === "string") return data;

  if (data.errors && typeof data.errors === "object") {
    const messages = Object.entries(data.errors).flatMap(([field, msgs]) => {
      const list = Array.isArray(msgs) ? msgs : [msgs];
      return list.filter(Boolean).map((msg) => `${field}: ${msg}`);
    });
    if (messages.length > 0) return messages.join(" ");
  }

  if (data.message) return data.message;
  if (data.title && data.title !== "One or more validation errors occurred.") return data.title;
  if (data.title) return data.title;
  return fallback;
}

/**
 * Map ASP.NET ModelState / FluentValidation errors to { fieldName: message }.
 * Useful for showing errors beside specific inputs (e.g. Email).
 */
export function getApiFieldErrors(err) {
  const data = err?.response?.data;
  const result = {};
  if (!data || typeof data !== "object") return result;

  const source = data.errors && typeof data.errors === "object" ? data.errors : data;
  if (!source || typeof source !== "object" || Array.isArray(source)) return result;

  Object.entries(source).forEach(([key, msgs]) => {
    const list = Array.isArray(msgs) ? msgs : [msgs];
    const message = list.filter(Boolean).map(String)[0];
    if (!message) return;
    const normalized = String(key)
      .replace(/^\$./, "")
      .replace(/^fields\./i, "")
      .trim();
    const camel =
      normalized.charAt(0).toLowerCase() + normalized.slice(1).replace(/\s+/g, "");
    result[camel] = message;
    result[normalized.toLowerCase()] = message;
  });

  return result;
}

function cleanBody(body) {
  return Object.fromEntries(
    Object.entries(body).filter(([, value]) => value !== undefined && value !== null && value !== "")
  );
}

async function tryPost(endpoints, retryStatuses = [404]) {
  let lastError = null;

  for (const { path, body } of endpoints) {
    try {
      const response = await API.post(path, body);
      return response.data;
    } catch (err) {
      lastError = err;
      const status = err.response?.status;
      if (status && !retryStatuses.includes(status)) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error("Request failed.");
}

async function tryPostAll(endpoints) {
  let lastError = null;

  for (const { path, body } of endpoints) {
    try {
      const response = await API.post(path, body);
      return response.data;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError ?? new Error("Request failed.");
}

export async function fetchSignupRoles() {
  let lastError = null;

  for (const path of ROLE_ENDPOINTS) {
    try {
      const response = await API.get(path);
      const roles = getSignupRoles(response.data);

      if (roles.length > 0) {
        return roles;
      }

      console.warn(`No signup roles returned from ${path}`, response.data);
    } catch (err) {
      lastError = err;
      console.warn(`Failed to fetch roles from ${path}:`, err?.message ?? err);
    }
  }

  throw lastError ?? new Error("Unable to load roles from the server.");
}

/** Roles for admin user creation (includes Admin when returned by API). */
export async function fetchAssignableRoles() {
  let lastError = null;

  for (const path of ROLE_ENDPOINTS) {
    try {
      const response = await API.get(path);
      const roles = normalizeRoles(response.data).filter(
        (role) => role.name && role.name.trim().length > 0
      );

      if (roles.length > 0) {
        return roles;
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError ?? new Error("Unable to load roles from the server.");
}

export async function registerUser(payload) {
  const response = await API.post("/auth/register", payload);
  return response.data;
}

export async function loginUser(credentials) {
  const response = await API.post("/auth/login", credentials);
  return response.data;
}

/** Google sign-in. New users get { needsRole: true } until role and dateOfBirth are sent. */
export async function googleSignIn(payload) {
  const response = await API.post("/auth/google", cleanBody(payload));
  return response.data;
}

/**
 * After temp-password login (JWT): set a permanent password.
 * Body matches backend ChangePasswordRequest.
 */
export async function changePassword({ currentPassword, newPassword, confirmPassword, email }) {
  const body = cleanBody({
    currentPassword,
    newPassword,
    confirmPassword,
    email: email || undefined,
  });

  return tryPost([
    { path: "/auth/change-password", body },
    { path: "/auth/password/change", body },
  ]);
}

/**
 * Forgot-password recovery without JWT: email + temporary password + new password.
 */
export async function resetWithTemporaryPassword({
  email,
  currentPassword,
  newPassword,
}) {
  const trimmedEmail = String(email || "").trim();
  const bodyVariants = [
    cleanBody({
      email: trimmedEmail,
      currentPassword,
      newPassword,
    }),
    cleanBody({
      Email: trimmedEmail,
      CurrentPassword: currentPassword,
      NewPassword: newPassword,
    }),
  ];

  const endpoints = [];
  for (const body of bodyVariants) {
    endpoints.push({ path: "/auth/reset-password", body });
    endpoints.push({ path: "/auth/password/reset", body });
  }

  return tryPostAll(endpoints);
}

/** Map HTTP status to a safe user-facing auth error message. */
export function getAuthFlowErrorMessage(err, fallback = "Request failed.") {
  const status = err?.response?.status;
  const apiMessage = getApiErrorMessage(err, "");

  if (status === 401) {
    return apiMessage || "Authentication failed. Please sign in again.";
  }
  if (status === 403) {
    return apiMessage || "You are not allowed to perform this action.";
  }
  if (status === 404) {
    return apiMessage || "The requested resource was not found.";
  }
  if (status === 409) {
    return apiMessage || "This email or username is already registered.";
  }
  if (status === 410) {
    return apiMessage || "This temporary password has expired. Please request a new one.";
  }
  if (status === 400) {
    return (
      apiMessage ||
      "Unable to complete this request. Check your details and try again."
    );
  }
  if (!err?.response || err?.code === "ERR_NETWORK" || status === 502 || status === 503 || status === 504) {
    return "Can't reach the server. Make sure the backend API is running, then try again.";
  }
  if (status >= 500) {
    return apiMessage || "Something went wrong on the server. Please try again.";
  }

  return apiMessage || fallback;
}

export async function fetchCurrentUser() {
  const response = await API.get("/roles/me");
  return response.data;
}

/** Step 1 — email a 6-digit password-reset OTP. */
export async function requestPasswordReset(email) {
  const trimmed = email.trim();
  const response = await API.post("/auth/forgot-password", { email: trimmed });
  const data = response.data ?? {};
  return {
    ...data,
    sessionId: data.sessionId ?? data.SessionId ?? null,
    email: data.email ?? data.Email ?? trimmed,
    otpSent: data.otpSent ?? data.OtpSent,
    success: data.success ?? data.Success,
  };
}

/** Signup or password-reset OTP verification. */
export async function verifyOtp({ email, otp, purpose = "signup", sessionId }) {
  const isReset =
    purpose === "reset-password" ||
    purpose === "ForgotPassword" ||
    purpose === "PasswordReset" ||
    purpose === "forgotpassword" ||
    purpose === "passwordreset";

  if (isReset) {
    const body = cleanBody({
      email: email.trim(),
      otp: String(otp).trim(),
      purpose: "reset-password",
      sessionId: sessionId || undefined,
    });
    const response = await API.post("/auth/password/verify-otp", body);
    return response.data;
  }

  const body = cleanBody({
    email: email.trim(),
    otp: String(otp).trim(),
    sessionId: sessionId || undefined,
  });
  const response = await API.post("/auth/signup/verify", body);
  return response.data;
}

/** Resend signup OTP or password-reset OTP. */
export async function resendOtp({ email, purpose = "signup", sessionId }) {
  const response = await API.post("/auth/resend-otp", cleanBody({
    email: email.trim(),
    purpose,
    sessionId: sessionId || undefined,
  }));
  return response.data;
}

/**
 * Step 3 — set a new password after OTP verification.
 * Requires email + sessionId from verify-otp.
 */
export async function resetPassword({
  email,
  sessionId,
  newPassword,
}) {
  const body = {
    email: String(email || "").trim(),
    sessionId: String(sessionId || "").trim(),
    newPassword,
  };

  return tryPost(
    [
      { path: "/auth/reset-password", body },
      { path: "/auth/password/reset", body },
    ],
    [404]
  );
}

export function extractResetToken(data, fallbackOtp = "") {
  return (
    data?.token ??
    data?.resetToken ??
    data?.passwordResetToken ??
    data?.Token ??
    fallbackOtp
  );
}

export { normalizeRoles, getSignupRoles };
