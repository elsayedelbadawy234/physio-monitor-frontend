import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

interface SectionHeadingProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  className?: string;
}

export default function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "max-w-3xl",
        align === "center" ? "mx-auto text-center" : "text-start",
        className,
      )}
    >
      {eyebrow && (
        <p className="mb-3 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-cyan-bright/90">
          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-cyan-bright" />
          {eyebrow}
        </p>
      )}
      <h2 className="text-2xl font-semibold leading-tight text-ink sm:text-3xl lg:text-[2.15rem]">{title}</h2>
      {description && (
        <p className="mt-4 text-sm leading-relaxed text-muted sm:text-[15px]">{description}</p>
      )}
    </div>
  );
}
