import { useI18n, trNode } from "../../i18n";
import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

export interface InfoItem {
  label: string;
  value: ReactNode;
  /** Tailwind text colour class for the value (metric variant). */
  tone?: string;
  span?: boolean;
}

interface InfoGridProps {
  items: InfoItem[];
  /** "details" is a compact label/value tile; "metric" shows a large value. */
  variant?: "details" | "metric";
  className?: string;
}

/** Label/value tiles shared by patient information, session details and analysis metrics. */
export default function InfoGrid({ items, variant = "details", className }: InfoGridProps) {
  const { t } = useI18n();
  return (
    <dl className={cn(className)}>
      {items.map((item) => (
        <div
          key={item.label}
          className={cn(
            "min-w-0 border border-white/10 bg-white/[0.03]",
            variant === "metric" ? "rounded-card-sm px-3 py-2.5" : "rounded-control px-3 py-2",
            item.span && "col-span-2",
          )}
        >
          <dt className={variant === "metric" ? "text-[11px] leading-tight text-muted" : "type-overline !text-[10.5px]"}>{t(item.label)}</dt>
          <dd
            className={cn(
              "mt-0.5 break-words",
              variant === "metric" ? cn("mt-1 font-display text-[22px] font-semibold", item.tone ?? "text-ink") : "text-[13.5px] font-medium text-ink",
            )}
          >
            {trNode(t, item.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
