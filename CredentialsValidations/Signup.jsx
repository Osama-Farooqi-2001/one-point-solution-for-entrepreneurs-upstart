import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { fetchSignupRoles, registerUser } from "../src/api/authApi";
import AuthPageShell from "../src/components/ui/AuthPageShell";
import AppIcon from "../src/components/ui/AppIcon";
import GoogleSignInButton from "../src/components/auth/GoogleSignInButton";
import PasswordRulesPopup, {
  PasswordRulesInfoButton,
} from "../src/components/ui/PasswordRulesPopup";
import { useAuthExit } from "../src/hooks/useAuthExit";
import { authLinkState } from "../src/utils/authReturn";
import { sendWelcomeProfileNotification } from "../src/api/notificationsApi";
import {
  validateEmail,
  validatePassword,
} from "../src/utils/passwordValidation";

const inputClass =
  "w-full px-4 py-3 bg-slate-50 text-gray-900 placeholder-gray-400 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition duration-200";

const todayIso = () => new Date().toISOString().slice(0, 10);

/** Parse typed DOB into YYYY-MM-DD, or "" if empty, or null if invalid. */
function parseDobInput(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return "";

  let year;
  let month;
  let day;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  const dmy = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(value);

  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else if (dmy) {
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  } else {
    return null;
  }

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  const isoOut = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  if (isoOut > todayIso()) return null;
  return isoOut;
}

function validateDob(raw) {
  const parsed = parseDobInput(raw);
  if (parsed === "") return "Date of birth is required.";
  if (parsed == null) {
    return "Enter a valid date (DD/MM/YYYY or YYYY-MM-DD).";
  }
  return "";
}

export default function Signup() {
  const navigate = useNavigate();
  const location = useLocation();
  const exitAuth = useAuthExit();

  const [roles, setRoles] = useState([]);
  const [rolesLoading, setRolesLoading] = useState(true);
  const [rolesError, setRolesError] = useState("");
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [dobError, setDobError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const [formData, setFormData] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    email: "",
    dob: "",
    role: "",
    password: "",
  });
  const dobPickerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    const loadRoles = async () => {
      setRolesLoading(true);
      setRolesError("");

      try {
        const data = await fetchSignupRoles();
        if (!cancelled) setRoles(data);
      } catch (err) {
        console.error("Roles fetch error:", err);
        if (!cancelled) {
          setRolesError(
            "Unable to load roles. Make sure the backend is running and refresh the page."
          );
        }
      } finally {
        if (!cancelled) setRolesLoading(false);
      }
    };

    loadRoles();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError("");
    if (name === "email") setEmailError("");
    if (name === "password") setPasswordError("");
    if (name === "dob") setDobError("");
  };

  const handleEmailBlur = () => {
    const trimmed = formData.email.trim();
    if (trimmed !== formData.email) {
      setFormData((prev) => ({ ...prev, email: trimmed }));
    }
    setEmailError(validateEmail(trimmed));
  };

  const handleDobBlur = () => {
    const parsed = parseDobInput(formData.dob);
    if (parsed) {
      setFormData((prev) => ({ ...prev, dob: parsed }));
      setDobError("");
      return;
    }
    setDobError(validateDob(formData.dob));
  };

  const handleDobPicker = (e) => {
    const value = e.target.value;
    if (!value) return;
    setFormData((prev) => ({ ...prev, dob: value }));
    setDobError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setPasswordError("");
    setDobError("");

    const trimmedEmail = formData.email.trim();
    if (trimmedEmail !== formData.email) {
      setFormData((prev) => ({ ...prev, email: trimmedEmail }));
    }

    const nextEmailError = validateEmail(trimmedEmail);
    setEmailError(nextEmailError);

    const nextPasswordError = validatePassword(formData.password);
    setPasswordError(nextPasswordError);

    const nextDobError = validateDob(formData.dob);
    setDobError(nextDobError);

    if (nextEmailError || nextPasswordError || nextDobError) return;

    const dateOfBirth = parseDobInput(formData.dob);

    setLoading(true);

    try {
      const result = await registerUser({
        firstName: formData.firstName,
        middleName: formData.middleName || null,
        lastName: formData.lastName,
        username: trimmedEmail.split("@")[0],
        email: trimmedEmail,
        dateOfBirth,
        role: formData.role,
        password: formData.password,
      });

      if (result?.otpSent === false || result?.success === false) {
        throw Object.assign(
          new Error(result?.message || "We could not send the verification email."),
          { response: { data: result } }
        );
      }

      try {
        await sendWelcomeProfileNotification(result?.userId ?? result?.id);
      } catch {
        /* backend may create welcome notification automatically on register */
      }

      const params = new URLSearchParams({
        email: trimmedEmail,
        purpose: "signup",
      });
      if (result?.sessionId) params.set("sessionId", result.sessionId);

      navigate(`/verify-otp?${params.toString()}`, {
        replace: true,
        state: { ...authLinkState(location), otpIssuedAt: Date.now() },
      });
    } catch (err) {
      console.error("Signup error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to complete registration. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const availableRoles = roles;

  const roleDropdownMessage = rolesLoading
    ? "Loading roles..."
    : rolesError
      ? "Could not load roles"
      : availableRoles.length === 0
        ? "No roles available"
        : "Select a role";

  return (
    <AuthPageShell className="max-w-lg" onClose={exitAuth}>
      <div className="text-center mb-8">
        <h2 className="text-2xl sm:text-3xl font-bold text-blue-950 tracking-tight">
          Create your account
        </h2>
        <p className="text-gray-400 text-xs sm:text-sm mt-1">
          Join Upstart in a few simple steps.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5 pl-1">
              First name
            </label>
            <input
              type="text"
              name="firstName"
              required
              value={formData.firstName}
              onChange={handleChange}
              placeholder="John"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5 pl-1">
              Middle name
            </label>
            <input
              type="text"
              name="middleName"
              value={formData.middleName}
              onChange={handleChange}
              placeholder=""
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5 pl-1">
              Last name
            </label>
            <input
              type="text"
              name="lastName"
              required
              value={formData.lastName}
              onChange={handleChange}
              placeholder="Doe"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5 pl-1">
            Email
          </label>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            value={formData.email}
            onChange={handleChange}
            onBlur={handleEmailBlur}
            placeholder="example@email.com"
            aria-invalid={Boolean(emailError)}
            className={`${inputClass} ${
              emailError ? "border-red-300 focus:ring-red-500 focus:border-red-500" : ""
            }`}
          />
          {emailError && (
            <p className="mt-1.5 text-xs text-red-600 pl-1">{emailError}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="dob"
            className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5 pl-1"
          >
            Date of birth
          </label>
          <div className="relative">
            <input
              id="dob"
              type="text"
              name="dob"
              required
              inputMode="numeric"
              autoComplete="bday"
              value={formData.dob}
              onChange={handleChange}
              onBlur={handleDobBlur}
              aria-invalid={Boolean(dobError)}
              className={`${inputClass} pr-12 ${
                dobError ? "border-red-300 focus:ring-red-500 focus:border-red-500" : ""
              }`}
            />
            <input
              ref={dobPickerRef}
              type="date"
              tabIndex={-1}
              max={todayIso()}
              value={parseDobInput(formData.dob) || ""}
              onChange={handleDobPicker}
              className="pointer-events-none absolute h-0 w-0 opacity-0"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => {
                try {
                  dobPickerRef.current?.showPicker?.();
                } catch {
                  dobPickerRef.current?.click();
                }
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-blue-600"
              aria-label="Open calendar"
              title="Pick a date"
            >
              <AppIcon name="calendar" size="sm" />
            </button>
          </div>
          {dobError ? (
            <p className="mt-1.5 text-xs text-red-600 pl-1">{dobError}</p>
          ) : (
            <p className="mt-1.5 text-xs text-slate-400 pl-1">
              Type your date, or use the calendar icon.
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5 pl-1">
            I am joining as
          </label>
          <select
            name="role"
            value={formData.role}
            onChange={handleChange}
            required
            disabled={rolesLoading || availableRoles.length === 0}
            className={inputClass}
          >
            <option value="" disabled>
              {roleDropdownMessage}
            </option>
            {availableRoles.map((role) => (
              <option key={role.name} value={role.name}>
                {role.name}
              </option>
            ))}
          </select>
          {rolesError && (
            <p className="mt-1.5 text-xs text-red-600">{rolesError}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5 pl-1">
            Password
          </label>
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                required
                autoComplete="new-password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Create a strong password"
                className={`${inputClass} pr-16`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-blue-600 transition text-xs font-semibold"
              >
                {showPassword ? "HIDE" : "SHOW"}
              </button>
            </div>
            <PasswordRulesInfoButton onOpen={() => setRulesOpen(true)} />
          </div>
          {passwordError && (
            <p className="mt-1.5 text-xs text-red-600 pl-1">{passwordError}</p>
          )}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold py-3 px-4 rounded-xl transition shadow-md"
        >
          {loading ? "Creating account..." : "Sign up"}
        </button>
      </form>

      <GoogleSignInButton />

      <div className="mt-8 text-center border-t border-gray-100 pt-6">
        <p className="text-xs sm:text-sm text-gray-500">
          Already have an account?{" "}
          <Link
            to="/login"
            state={authLinkState(location)}
            className="font-bold text-blue-600 hover:text-blue-500 hover:underline transition"
          >
            Sign in
          </Link>
        </p>
      </div>

      <PasswordRulesPopup open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </AuthPageShell>
  );
}
