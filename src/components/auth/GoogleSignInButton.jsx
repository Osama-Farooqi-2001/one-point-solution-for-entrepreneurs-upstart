import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { googleSignIn, getAuthFlowErrorMessage } from "../../api/authApi";
import { sendWelcomeProfileNotification } from "../../api/notificationsApi";
import {
  applyLoginSession,
  clearAuthSession,
  getPostAuthRoute,
} from "../../utils/authSession";
import RolePickerModal from "./RolePickerModal";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCRIPT_SRC = "https://accounts.google.com/gsi/client";

let scriptPromise = null;

function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();

  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      scriptPromise = null;
      script.remove();
      reject(new Error("Google script failed to load."));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export default function GoogleSignInButton() {
  const navigate = useNavigate();
  const buttonRef = useRef(null);
  const onCredentialRef = useRef(null);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Set when Google verified a new person who still has to choose a role.
  const [pending, setPending] = useState(null);

  const submit = async (credential, extra = {}) => {
    setLoading(true);
    setError("");

    try {
      const data = await googleSignIn({ credential, ...extra });

      if (data.needsRole) {
        setPending({
          credential,
          email: data.email,
          firstName: data.firstName,
          roles: data.roles ?? [],
        });
        return;
      }

      clearAuthSession();
      const session = applyLoginSession(data);

      if (data.isNewUser) {
        sendWelcomeProfileNotification(data.userId).catch(() => {});
      }

      navigate(getPostAuthRoute({ ...data, ...session }), { replace: true });
    } catch (err) {
      setError(getAuthFlowErrorMessage(err, "Google sign-in failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  // Google keeps the first callback it is given, so route it through a ref.
  useEffect(() => {
    onCredentialRef.current = (response) => submit(response.credential);
  });

  useEffect(() => {
    if (!CLIENT_ID) return undefined;
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        const container = buttonRef.current;
        if (cancelled || !container) return;

        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (response) => onCredentialRef.current?.(response),
        });
        container.replaceChildren();
        window.google.accounts.id.renderButton(container, {
          type: "standard",
          theme: "outline",
          // Large buttons show the last Google account's name and email, even after logout.
          size: "medium",
          text: "continue_with",
          shape: "pill",
          width: Math.min(container.offsetWidth || 320, 400),
        });
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load Google sign-in. Check your connection and refresh.");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!CLIENT_ID) return null;

  return (
    <div className="mt-6">
      <div className="flex items-center gap-3 mb-5">
        <span className="h-px flex-1 bg-gray-200" />
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">or</span>
        <span className="h-px flex-1 bg-gray-200" />
      </div>

      <div ref={buttonRef} className="flex min-h-11 w-full justify-center" />

      {loading && !pending && (
        <p className="mt-3 text-center text-sm text-gray-500">Signing in...</p>
      )}
      {error && !pending && (
        <div className="mt-3 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      {pending && (
        <RolePickerModal
          {...pending}
          loading={loading}
          error={error}
          onSubmit={(extra) => submit(pending.credential, extra)}
          onCancel={() => {
            setPending(null);
            setError("");
          }}
        />
      )}
    </div>
  );
}
