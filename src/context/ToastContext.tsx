import { useI18n } from "../i18n";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { cn } from "../utils/cn";

export type ToastKind = "success" | "error" | "warning" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  title: string;
  detail?: string;
}

interface ToastApi {
  success: (title: string, detail?: string) => void;
  error: (title: string, detail?: string) => void;
  warning: (title: string, detail?: string) => void;
  info: (title: string, detail?: string) => void;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const MAX_VISIBLE = 4;
const DURATION: Record<ToastKind, number> = { success: 4500, info: 5000, warning: 6500, error: 8000 };

const STYLE: Record<ToastKind, { box: string; icon: ReactNode }> = {
  success: { box: "border-success/40 text-success", icon: <CheckCircle2 aria-hidden="true" className="icon-md" /> },
  error: { box: "border-danger/45 text-danger", icon: <AlertCircle aria-hidden="true" className="icon-md" /> },
  warning: { box: "border-warning/40 text-warning", icon: <TriangleAlert aria-hidden="true" className="icon-md" /> },
  info: { box: "border-cyan-bright/35 text-cyan-bright", icon: <Info aria-hidden="true" className="icon-md" /> },
};

function Toast({ item, onClose }: { item: ToastItem; onClose: (id: number) => void }) {
  const { t } = useI18n();
  useEffect(() => {
    const t = window.setTimeout(() => onClose(item.id), DURATION[item.kind]);
    return () => window.clearTimeout(t);
  }, [item.id, item.kind, onClose]);

  const style = STYLE[item.kind];
  return (
    <li
      data-toast={item.kind}
      role={item.kind === "error" ? "alert" : "status"}
      className={cn("toast-in pointer-events-auto flex items-start gap-3 rounded-card-sm border bg-navy-850/95 px-4 py-3 shadow-[var(--shadow-popover)] backdrop-blur", style.box)}
    >
      <span className="mt-0.5 shrink-0">{style.icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold leading-snug text-ink">{item.title}</p>
        {item.detail && <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{item.detail}</p>}
      </div>
      <button
        type="button"
        onClick={() => onClose(item.id)}
        aria-label={t("Dismiss notification")}
        className="-me-1 -mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-white/10 hover:text-ink"
      >
        <X aria-hidden="true" className="icon-sm" />
      </button>
    </li>
  );
}

/**
 * Global toast messages. Frontend-only: a toast never claims a real device,
 * server or model was involved. Wording is the caller's responsibility, so
 * toasts describe the outcome of the action that produced them.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const lastKey = useRef({ key: "", at: 0 });

  const dismiss = useCallback((id: number) => setItems((cur) => cur.filter((t) => t.id !== id)), []);

  const push = useCallback((kind: ToastKind, title: string, detail?: string) => {
    const key = `${kind}|${title}|${detail ?? ""}`;
    const now = Date.now();
    // Ignore an identical toast fired twice in quick succession (double click, StrictMode).
    if (lastKey.current.key === key && now - lastKey.current.at < 600) return;
    lastKey.current = { key, at: now };
    const id = nextId.current++;
    setItems((cur) => [...cur, { id, kind, title, detail }].slice(-MAX_VISIBLE));
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (t, d) => push("success", t, d),
      error: (t, d) => push("error", t, d),
      warning: (t, d) => push("warning", t, d),
      info: (t, d) => push("info", t, d),
      dismiss,
    }),
    [push, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ul
        aria-label={t("Notifications")}
        className="pointer-events-none fixed inset-x-3 bottom-3 z-[90] flex flex-col gap-2 sm:inset-x-auto sm:bottom-5 sm:end-5 sm:w-[380px]"
      >
        {items.map((item) => (
          <Toast key={item.id} item={item} onClose={dismiss} />
        ))}
      </ul>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
