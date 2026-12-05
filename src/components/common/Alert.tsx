import { useI18n, trNode } from "../../i18n";
import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { cn } from "../../utils/cn";

type AlertVariant = "success" | "error" | "info" | "warning";

interface AlertProps {
  variant?: AlertVariant;
  title: string;
  children?: ReactNode;
  className?: string;
}

const STYLES: Record<AlertVariant, { box: string; icon: ReactNode }> = {
  success: {
    box: "border-success/35 bg-success/10 text-success",
    icon: <CheckCircle2 aria-hidden="true" className="h-[18px] w-[18px]" />,
  },
  error: {
    box: "border-danger/40 bg-danger/10 text-danger",
    icon: <AlertCircle aria-hidden="true" className="h-[18px] w-[18px]" />,
  },
  info: {
    box: "border-cyan-bright/30 bg-cyan-bright/10 text-cyan-bright",
    icon: <Info aria-hidden="true" className="h-[18px] w-[18px]" />,
  },
  warning: {
    box: "border-warning/35 bg-warning/10 text-warning",
    icon: <TriangleAlert aria-hidden="true" className="h-[18px] w-[18px]" />,
  },
};

export default function Alert({ variant = "info", title, children, className }: AlertProps) {
  const { t } = useI18n();
  const styles = STYLES[variant];

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      aria-live={variant === "error" ? "assertive" : "polite"}
      className={cn("flex items-start gap-3 rounded-xl border px-4 py-3", styles.box, className)}
    >
      <span className="mt-[1px] shrink-0">{styles.icon}</span>
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold leading-snug text-ink">{t(title)}</p>
        {children && <div className="text-[13px] leading-relaxed text-muted">{trNode(t, children)}</div>}
      </div>
    </div>
  );
}
