import { useI18n } from "../../i18n";
import type { InputHTMLAttributes, ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../../utils/cn";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className"> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  icon?: LucideIcon;
  rightSlot?: ReactNode;
  containerClassName?: string;
  inputClassName?: string;
}

export default function Input({
  id,
  label,
  error,
  hint,
  icon: Icon,
  rightSlot,
  containerClassName,
  inputClassName,
  required,
  ...rest
}: InputProps) {
  const { t } = useI18n();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("space-y-2", containerClassName)}>
      <label htmlFor={id} className="block text-[13px] font-medium text-muted">
        {t(label)}
        {required && (
          <span className="ms-1 text-pink-hot" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <div className="relative">
        {Icon && (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute start-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted/60"
          />
        )}

        <input
          id={id}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-12 w-full rounded-xl border bg-navy-900/70 text-sm text-ink transition-colors duration-200",
            "placeholder:text-muted/45",
            "focus:outline-none focus:ring-2 focus:ring-cyan-bright/35",
            Icon ? "ps-11" : "ps-3.5",
            rightSlot ? "pe-12" : "pe-3.5",
            error
              ? "border-danger/60 focus:border-danger/70 focus:ring-danger/30"
              : "border-white/10 hover:border-white/20 focus:border-cyan-bright/60",
            inputClassName,
          )}
          {...rest}
        />

        {rightSlot && <div className="absolute inset-y-0 end-1.5 flex items-center">{rightSlot}</div>}
      </div>

      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-xs leading-relaxed text-danger">
          <AlertCircle aria-hidden="true" className="mt-[1px] h-3.5 w-3.5 shrink-0" />
          <span>{t(error)}</span>
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs leading-relaxed text-muted/70">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
