import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  X,
  XCircle,
} from "lucide-react";
import { registerToastBridge, toast as toastApi } from "./toast";

const ToastContext = createContext(null);

let toastSeq = 0;

const TYPE_META = {
  success: {
    Icon: CheckCircle2,
    iconClass: "text-emerald-600",
  },
  error: {
    Icon: XCircle,
    iconClass: "text-red-600",
  },
  warning: {
    Icon: AlertTriangle,
    iconClass: "text-amber-600",
  },
  info: {
    Icon: Info,
    iconClass: "text-[#0a66c2]",
  },
  loading: {
    Icon: Loader2,
    iconClass: "animate-spin text-[#0a66c2]",
  },
  default: {
    Icon: null,
    iconClass: "",
  },
};

function resolveType(options = {}) {
  return options.type || options.tone || "default";
}

function ToastCard({ item, onClose }) {
  const meta = TYPE_META[item.type] || TYPE_META.default;
  const Icon = meta.Icon;
  const showIcon = item.type && item.type !== "default" && Icon;

  return (
    <div
      role="status"
      data-slot="toast"
      className="pointer-events-auto relative w-full overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_10px_40px_-12px_rgba(15,23,42,0.28)] ring-1 ring-slate-900/5"
      style={{
        animation: "upstart-toast-in 220ms cubic-bezier(0.16, 1, 0.3, 1)",
      }}
    >
      <div className="flex items-start gap-3 p-4">
        {showIcon ? (
          <span
            className={`mt-0.5 inline-flex shrink-0 ${meta.iconClass}`}
            aria-hidden="true"
          >
            <Icon size={18} strokeWidth={2} />
          </span>
        ) : null}

        <div className="min-w-0 flex-1 space-y-1">
          {item.title ? (
            <p
              data-slot="toast-title"
              className="text-sm font-semibold leading-snug text-slate-900"
            >
              {item.title}
            </p>
          ) : null}
          {item.description ? (
            <p
              data-slot="toast-description"
              className="text-sm leading-snug text-slate-500"
            >
              {item.description}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-start gap-1.5">
          {item.actionProps ? (
            <button
              type="button"
              data-slot="toast-action"
              className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#0a66c2]/40 hover:bg-[#0a66c2]/5 hover:text-[#0a66c2]"
              onClick={(e) => {
                item.actionProps.onClick?.(e);
              }}
            >
              {item.actionProps.children ?? "Action"}
            </button>
          ) : null}

          <button
            type="button"
            data-slot="toast-close"
            onClick={() => onClose(item.id)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Dismiss"
          >
            <X size={14} strokeWidth={2.25} />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Platform toast — shadcn / Base UI style.
 *
 *   const id = toast.add({
 *     title: "Event created",
 *     description: "Sunday, December 3 at 9:00 AM",
 *     actionProps: { children: "Undo", onClick() { toast.close(id) } },
 *   })
 *
 * Hook: const { showToast, toast } = useToast()
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const close = useCallback((id) => {
    if (id == null) {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current.clear();
      setToasts([]);
      return;
    }
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const add = useCallback(
    (options = {}) => {
      const title = String(options.title ?? options.message ?? "").trim();
      const description = String(options.description ?? "").trim();
      if (!title && !description) return null;

      const id = options.id ?? ++toastSeq;
      const type = resolveType(options);
      const duration =
        options.duration ??
        options.timeout ??
        (type === "loading"
          ? 0
          : type === "error"
            ? 5200
            : options.actionProps
              ? 6000
              : 4000);

      setToasts((prev) => [
        ...prev.slice(-4),
        {
          id,
          title: title || null,
          description: description || null,
          type,
          duration,
          actionProps: options.actionProps || null,
        },
      ]);

      if (duration > 0) {
        const existing = timersRef.current.get(id);
        if (existing) window.clearTimeout(existing);
        timersRef.current.set(
          id,
          window.setTimeout(() => close(id), duration)
        );
      }

      return id;
    },
    [close]
  );

  useEffect(() => registerToastBridge({ add, close }), [add, close]);

  useEffect(
    () => () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current.clear();
    },
    []
  );

  /** Backward-compatible helper used across the dashboard. */
  const showToast = useCallback(
    (message, options = {}) => {
      if (message && typeof message === "object" && !Array.isArray(message)) {
        return add(message);
      }
      const text = String(message ?? "").trim();
      if (!text && !options.title && !options.description) return null;
      return add({
        title: options.title || text,
        description: options.description || (options.title ? text : ""),
        type: options.type || options.tone || "success",
        tone: options.tone || options.type,
        duration: options.duration ?? options.timeout,
        actionProps: options.actionProps,
      });
    },
    [add]
  );

  const value = useMemo(
    () => ({
      showToast,
      dismissToast: close,
      toast: { add, close },
    }),
    [showToast, close, add]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <style>{`
        @keyframes upstart-toast-in {
          from { opacity: 0; transform: translateY(-8px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
      <div
        className="pointer-events-none fixed right-4 top-4 z-[200] flex w-[min(100%-1.5rem,22.5rem)] flex-col gap-2.5"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Notifications"
      >
        {toasts.map((item) => (
          <ToastCard key={item.id} item={item} onClose={close} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: (message, options) =>
        toastApi.add(
          typeof message === "object" && message
            ? message
            : { title: String(message || ""), ...options }
        ),
      dismissToast: (id) => toastApi.close(id),
      toast: toastApi,
    };
  }
  return ctx;
}

export { toastApi as toast };
