import { useId } from "react";
import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

interface TooltipProps {
  text: string;
  children: ReactNode;
  side?: "top" | "bottom" | "right";
  className?: string;
}

/** CSS-only tooltip. Shows on hover and on keyboard focus of the wrapped control. */
export default function Tooltip({ text, children, side = "top", className }: TooltipProps) {
  const id = useId();
  return (
    <span className={cn("group/tip relative inline-flex", className)} aria-describedby={id}>
      {children}
      <span
        id={id}
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-50 w-max max-w-[220px] rounded-control border border-cyan-bright/25 bg-navy-850 px-2.5 py-1.5 text-center text-[11.5px] font-medium leading-snug text-ink opacity-0 shadow-[var(--shadow-popover)] transition-opacity duration-150 group-focus-within/tip:opacity-100 group-hover/tip:opacity-100",
          side === "top" && "bottom-full left-1/2 mb-2 -translate-x-1/2",
          side === "bottom" && "left-1/2 top-full mt-2 -translate-x-1/2",
          side === "right" && "start-full top-1/2 ms-2 -translate-y-1/2",
        )}
      >
        {text}
      </span>
    </span>
  );
}
