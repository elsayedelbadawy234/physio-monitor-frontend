import { useI18n, trNode } from "../../i18n";
import type { ReactNode } from "react";
import { cn } from "../../utils/cn";
import type { Severity } from "../../data/clinical";

const TONES: Record<Severity | "info" | "neutral", string> = {
  normal: "border-success/35 bg-success/10 text-success",
  warning: "border-warning/35 bg-warning/10 text-warning",
  critical: "border-danger/40 bg-danger/10 text-danger",
  info: "border-cyan-bright/35 bg-cyan-bright/10 text-cyan-bright",
  neutral: "border-white/15 bg-white/5 text-muted",
};

export default function StatusPill({
  tone = "neutral",
  children,
  dot = false,
  className,
}: {
  tone?: Severity | "info" | "neutral";
  children: ReactNode;
  dot?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold", TONES[tone], className)}>
      {dot && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current pulse-soft" />}
      {trNode(t, children)}
    </span>
  );
}
