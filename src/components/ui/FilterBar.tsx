import { useI18n } from "../../i18n";
import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

interface FilterChipsProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  trailing?: ReactNode;
  className?: string;
}

/** Pill-style single-choice filter used for chart filters. */
export function FilterChips<T extends string>({ label, value, options, onChange, trailing, className }: FilterChipsProps<T>) {
  const { t } = useI18n();
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)} role="group" aria-label={t(label)}>
      <span className="text-[12px] text-muted">{t(label)}</span>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors",
            value === o.value ? "border-cyan-bright/50 bg-cyan-bright/10 text-cyan-bright" : "border-white/10 text-muted hover:text-ink",
          )}
        >
          {t(o.label)}
        </button>
      ))}
      {trailing && <span className="ms-auto text-[12px] text-muted">{trailing}</span>}
    </div>
  );
}

/** Responsive grid for FormField filters. */
export function FilterGrid({ children, columns = 5 }: { children: ReactNode; columns?: 3 | 4 | 5 }) {
  const cols = columns === 5 ? "xl:grid-cols-5" : columns === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3";
  return <div className={cn("grid gap-3 sm:grid-cols-2", cols)}>{children}</div>;
}
