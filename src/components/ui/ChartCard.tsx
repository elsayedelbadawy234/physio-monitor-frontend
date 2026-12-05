import { useI18n, trNode } from "../../i18n";
import type { ReactNode } from "react";
import { cn } from "../../utils/cn";
import { EmptyState, ErrorState, LoadingBlock } from "../clinical/States";

interface ChartCardProps {
  title: string;
  /** "plain" is a nested tile (used inside a Panel). */
  children: ReactNode;
  height?: number;
  loading?: boolean;
  error?: string;
  empty?: boolean;
  emptyText?: string;
  caption?: ReactNode;
  className?: string;
}

/**
 * Titled chart tile with built-in loading, empty and error states.
 * The chart itself goes in as children and fills the fixed-height box.
 */
export default function ChartCard({ title, children, height = 210, loading, error, empty, emptyText, caption, className }: ChartCardProps) {
  const { t } = useI18n();
  return (
    <figure className={cn("min-w-0 rounded-card-sm border border-white/10 bg-white/[0.03] p-3", className)}>
      <figcaption className="mb-2 text-[13px] font-semibold text-ink">{t(title)}</figcaption>
      <div className="w-full min-w-0" style={{ height }}>
        {loading ? (
          <LoadingBlock label={t("Loading chart")} className="h-full min-h-0" />
        ) : error ? (
          <ErrorState title={t("Chart unavailable")}>{t(error)}</ErrorState>
        ) : empty ? (
          <EmptyState title={emptyText ?? t("No values for this patient yet.")} />
        ) : (
          children
        )}
      </div>
      {caption && <p className="mt-2 text-[12px] text-muted">{trNode(t, caption)}</p>}
    </figure>
  );
}
