import { useI18n, trNode } from "../../i18n";
import type { ReactNode } from "react";
import { cn } from "../../utils/cn";
import StatusPill from "./StatusPill";
import type { Severity } from "../../data/clinical";

type Tone = Severity | "info" | "neutral";

const HEADLINE: Record<Tone, string> = {
  normal: "text-success",
  warning: "text-cyan-bright",
  critical: "text-danger",
  info: "text-cyan-bright",
  neutral: "text-muted",
};

interface ClinicalResultCardProps {
  /** Small caption above the result, e.g. "Predicted disease". */
  eyebrow: string;
  headline: string;
  tone: Tone;
  confidenceLabel: string;
  /** 0 to 100. Omit for no bar value. */
  confidence?: number;
  badges?: { tone: Tone; label: string }[];
  message?: ReactNode;
  footnote?: ReactNode;
  /** Shown above the eyebrow (e.g. a pulsing icon). */
  lead?: ReactNode;
  headlineSize?: "md" | "lg";
}

/** Diagnosis-style result block used by Live Monitor and Manual Predictor. */
export default function ClinicalResultCard({ eyebrow, headline, tone, confidenceLabel, confidence, badges, message, footnote, lead, headlineSize = "lg" }: ClinicalResultCardProps) {
  const { t } = useI18n();
  const pct = confidence ?? 0;
  return (
    <div className="flex flex-col items-center gap-3 py-2 text-center">
      {lead}
      <p className="type-overline !tracking-[0.14em]">{t(eyebrow)}</p>
      <p className={cn("font-display font-semibold leading-none", headlineSize === "lg" ? "text-[34px]" : "text-[32px]", HEADLINE[tone])}>{t(headline)}</p>
      <p className="text-[14px] text-ink">{t(confidenceLabel)}</p>
      <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label={t(confidenceLabel)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
        <div className={cn("h-full rounded-full transition-all", tone === "critical" ? "bg-danger" : "bg-teal-glow")} style={{ width: `${pct}%` }} />
      </div>
      {badges && badges.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {badges.map((b) => (
            <StatusPill key={b.label} tone={b.tone}>
              {t(b.label)}
            </StatusPill>
          ))}
        </div>
      )}
      {message && <p className="max-w-sm text-[12.5px] text-muted">{trNode(t, message)}</p>}
      {footnote && <p className="text-[11px] text-muted/70">{trNode(t, footnote)}</p>}
    </div>
  );
}
