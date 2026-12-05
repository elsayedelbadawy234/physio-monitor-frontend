import { useI18n, trNode } from "../../i18n";
import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import Button from "../common/Button";
import { cn } from "../../utils/cn";

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/5 text-muted">
        <Inbox aria-hidden="true" className="h-6 w-6" />
      </span>
      <p className="text-sm font-semibold text-ink">{t(title)}</p>
      {children && <p className="max-w-sm text-[13px] text-muted">{trNode(t, children)}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title, children, onRetry }: { title: string; children?: ReactNode; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-danger/40 bg-danger/10 text-danger">
        <AlertTriangle aria-hidden="true" className="h-6 w-6" />
      </span>
      <p className="text-sm font-semibold text-ink">{t(title)}</p>
      {children && <p className="max-w-sm text-[13px] text-muted">{trNode(t, children)}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("Try again")}
        </Button>
      )}
    </div>
  );
}

export function LoadingBlock({ label, className }: { label?: string; className?: string }) {
  const { t } = useI18n();
  return (
    <div role="status" aria-live="polite" className={cn("flex min-h-[160px] items-center justify-center gap-2.5 text-sm text-muted", className)}>
      <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-cyan-bright" />
      {label ?? t("Loading")}
    </div>
  );
}
