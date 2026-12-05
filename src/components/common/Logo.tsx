import { useI18n } from "../../i18n";
import { useId } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../utils/cn";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  showTagline?: boolean;
  to?: string;
}

const MARK_SIZES = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
};

const TEXT_SIZES = {
  sm: "text-[15px]",
  md: "text-[17px]",
  lg: "text-xl",
};

export default function Logo({
  className,
  size = "md",
  showWordmark = true,
  showTagline = true,
  to = "/",
}: LogoProps) {
  const { t } = useI18n();
  const gradientId = `pm-logo-${useId().replace(/:/g, "")}`;

  const content = (
    <>
      <svg
        viewBox="0 0 48 48"
        className={cn(MARK_SIZES[size], "shrink-0")}
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#00D9FF" />
            <stop offset="0.55" stopColor="#A855F7" />
            <stop offset="1" stopColor="#F02F91" />
          </linearGradient>
        </defs>
        <path
          d="M24 40.5S10.5 32.4 10.5 22.4A8.3 8.3 0 0 1 24 16.7a8.3 8.3 0 0 1 13.5 5.7c0 10-13.5 18.1-13.5 18.1Z"
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M13 24.2h5.1l2.5-5 3.8 10.1 2.4-5.1h7.2"
          fill="none"
          stroke="#F4F8FF"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span className={cn("font-display font-semibold tracking-tight text-ink", TEXT_SIZES[size])}>
            {t("Physio Monitor")} <span className="text-cyan-bright">{t("AI")}</span>
          </span>
          {showTagline && (
            <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.28em] text-muted/80">
              {t("Clinical Platform")}
            </span>
          )}
        </span>
      )}
    </>
  );

  return (
    <Link
      to={to}
      className={cn(
        "inline-flex items-center gap-2.5 rounded-xl transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-bright/60 focus-visible:ring-offset-4 focus-visible:ring-offset-navy-950",
        className,
      )}
      aria-label={t("Physio Monitor AI - home")}
    >
      {content}
    </Link>
  );
}
