import { useI18n } from "../../i18n";
import { forwardRef } from "react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "../../utils/cn";

/** Class string for any raw control that cannot use the components below. */
export const fieldClass = "field-control";

interface FormFieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}

/** Label, control, hint and error message, wired together for accessibility. */
export function FormField({ id, label, hint, error, children, className }: FormFieldProps) {
  const { t } = useI18n();
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="type-label block">
        {t(label)}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-muted/70">{t(hint)}</p>}
      {error && (
        <p id={`${id}-err`} role="alert" className="text-[11px] text-danger">
          {t(error)}
        </p>
      )}
    </div>
  );
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function TextInput(
  { className, invalid, id, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      id={id}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid && id ? `${id}-err` : undefined}
      className={cn(fieldClass, className)}
      {...rest}
    />
  );
});

export const SelectInput = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function SelectInput({ className, ...rest }, ref) {
  return <select ref={ref} className={cn(fieldClass, className)} {...rest} />;
});

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn(fieldClass, className)} {...rest} />;
});

interface ToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  onLabel?: string;
  offLabel?: string;
}

/** Switch used for on/off settings such as the ECG stream. */
export function Toggle({ checked, onChange, label, onLabel, offLabel }: ToggleProps) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex h-10 w-full items-center justify-between rounded-control border px-3 text-[13px]",
        checked ? "border-cyan-bright/50 bg-cyan-bright/10 text-ink" : "border-white/10 text-muted",
      )}
    >
      {checked ? (onLabel ?? t("On")) : (offLabel ?? t("Off"))}
      <span className={cn("relative h-5 w-9 rounded-full transition-colors", checked ? "bg-cyan-bright" : "bg-white/20")}>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-[#fff] shadow transition-all", checked ? "start-[18px]" : "start-0.5")} />
      </span>
    </button>
  );
}
