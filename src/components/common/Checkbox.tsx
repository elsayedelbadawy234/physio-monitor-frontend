import { useId } from "react";
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "../../utils/cn";

interface CheckboxProps {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  error?: string;
}

export default function Checkbox({ id, checked, onChange, label, error }: CheckboxProps) {
  const errorId = useId();

  return (
    <div className="space-y-1.5">
      <div className="flex items-start gap-2.5">
        <span className="relative mt-0.5 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center">
          <input
            id={id}
            type="checkbox"
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="peer h-[18px] w-[18px] cursor-pointer appearance-none rounded-[5px] border border-white/20 bg-navy-900 transition-colors checked:border-cyan-bright checked:bg-cyan-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-bright/60 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-950"
          />
          <Check
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute h-3 w-3 text-on-accent transition-opacity",
              checked ? "opacity-100" : "opacity-0",
            )}
            strokeWidth={3.5}
          />
        </span>

        <label htmlFor={id} className="cursor-pointer text-[13px] leading-relaxed text-muted">
          {label}
        </label>
      </div>

      {error && (
        <p id={errorId} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
