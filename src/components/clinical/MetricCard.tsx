import { useI18n, trNode } from "../../i18n";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../../utils/cn";
import type { Severity } from "../../data/clinical";

const ACCENT: Record<string, string> = {
  pink: "text-pink-hot bg-pink-hot/10 border-pink-hot/25",
  cyan: "text-cyan-bright bg-cyan-bright/10 border-cyan-bright/25",
  teal: "text-teal-glow bg-teal-glow/10 border-teal-glow/25",
  purple: "text-purple-soft bg-purple-soft/10 border-purple-soft/25",
  danger: "text-danger bg-danger/10 border-danger/30",
  success: "text-success bg-success/10 border-success/25",
};

interface MetricCardProps {
  label: string;
  value: string;
  unit?: string;
  icon: LucideIcon;
  accent?: keyof typeof ACCENT;
  severity?: Severity;
  badge?: ReactNode;
  hint?: string;
  sparkline?: number[];
}

function Spark({ data }: { data: number[] }) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const points = data.map((d, i) => `${(i / (data.length - 1)) * 100},${28 - ((d - min) / span) * 24}`).join(" ");
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-8 w-20 shrink-0" aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

export default function MetricCard({ label, value, unit, icon: Icon, accent = "cyan", severity, badge, hint, sparkline }: MetricCardProps) {
  const { t } = useI18n();
  const tone = severity === "critical" ? "danger" : severity === "warning" ? "cyan" : accent;
  return (
    <div
      className={cn(
        "surface-card flex h-full items-center gap-3.5 rounded-card-sm p-4",
        severity === "critical" && "!border-danger/50",
        severity === "warning" && "!border-warning/40",
      )}
    >
      <span className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border", ACCENT[tone])}>
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] text-muted">{t(label)}</p>
        <p className="mt-0.5 flex items-baseline gap-1.5 font-display text-[24px] font-semibold leading-tight text-ink">
          {value}
          {unit && <span className="text-[13px] font-medium text-muted">{t(unit)}</span>}
        </p>
        {badge && <div className="mt-1">{badge}</div>}
        {hint && <p className="mt-1 text-[11px] text-muted/80">{trNode(t, hint)}</p>}
      </div>
      {sparkline && <span className={cn(ACCENT[tone].split(" ")[0])}><Spark data={sparkline} /></span>}
    </div>
  );
}
