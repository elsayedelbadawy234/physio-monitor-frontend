import { useI18n } from "../../i18n";
import { useMemo } from "react";
import { cn } from "../../utils/cn";

interface EcgLineProps {
  className?: string;
  strokeClassName?: string;
  beats?: number;
  strokeWidth?: number;
  animate?: boolean;
  label?: string;
}

const BEAT = "h10 l6 -3 l4 3 l3 -1 l3 9 l5 -36 l6 48 l5 -22 l4 3 q7 -8 13 0 h6";

/** Simple ECG waveform drawn from a repeated beat motif. */
export default function EcgLine({
  className,
  strokeClassName = "text-cyan-bright",
  beats = 6,
  strokeWidth = 2,
  animate = true,
  label,
}: EcgLineProps) {
  const { t } = useI18n();
  const path = useMemo(() => {
    let d = "M0 40";
    for (let index = 0; index < beats; index += 1) {
      d += ` ${BEAT}`;
    }
    return d;
  }, [beats]);

  return (
    <svg
      viewBox="0 0 620 80"
      preserveAspectRatio="none"
      role="img"
      aria-label={label ?? t("ECG waveform")}
      className={cn("w-full", strokeClassName, className)}
    >
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      {animate && (
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth + 1}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className="ecg-line opacity-80"
          aria-hidden="true"
        />
      )}
    </svg>
  );
}
