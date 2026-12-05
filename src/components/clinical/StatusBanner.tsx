import { useI18n, trNode } from "../../i18n";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../../utils/cn";

const TONES = {
  success: "border-success/35 bg-success/10 text-success",
  warning: "border-warning/35 bg-warning/10 text-warning",
  danger: "border-danger/40 bg-danger/10 text-danger",
  neutral: "border-white/15 bg-white/5 text-muted",
} as const;

/** One-line status strip (waiting for finger, device not connected, summary banner). */
export default function StatusBanner({ tone = "neutral", icon: Icon, children, className }: { tone?: keyof typeof TONES; icon?: LucideIcon; children: ReactNode; className?: string }) {
  const { t } = useI18n();
  return (
    <div role="status" className={cn("flex items-center gap-2.5 rounded-card-sm border px-4 py-3 text-[13px] font-medium", TONES[tone], className)}>
      {Icon && <Icon aria-hidden="true" className="icon-md shrink-0" />}
      <span className="min-w-0">{trNode(t, children)}</span>
    </div>
  );
}
