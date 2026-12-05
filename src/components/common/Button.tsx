import { forwardRef } from "react";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { cn } from "../../utils/cn";

type Variant = "primary" | "secondary" | "ghost" | "outline" | "danger";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  variant?: Variant;
  size?: Size;
  /** Renders a router link when set. */
  to?: string;
  /** Renders a plain anchor when set (in-page hash links). */
  href?: string;
  fullWidth?: boolean;
  loading?: boolean;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  className?: string;
  children?: ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-gradient-to-r from-cyan-bright to-electric text-on-accent font-semibold shadow-[0_14px_36px_-16px_rgba(0,217,255,0.95)] hover:brightness-110 hover:shadow-[0_18px_44px_-14px_rgba(0,217,255,1)]",
  secondary:
    "border border-white/15 bg-white/[0.05] text-ink hover:border-cyan-bright/45 hover:bg-white/[0.09]",
  ghost: "text-muted hover:bg-white/[0.06] hover:text-ink",
  outline: "border border-cyan-bright/45 text-cyan-bright hover:bg-cyan-bright/10",
  danger: "bg-danger font-semibold text-[#fff] hover:brightness-110",
};

const SIZES: Record<Size, string> = {
  sm: "h-9 gap-1.5 rounded-lg px-3.5 text-[13px]",
  md: "h-11 gap-2 rounded-xl px-5 text-sm",
  lg: "h-[52px] gap-2 rounded-xl px-6 text-[15px]",
};

const BASE =
  "relative inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-all duration-200 active:translate-y-px disabled:pointer-events-none disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-bright/70 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-950";

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    to,
    href,
    fullWidth = false,
    loading = false,
    iconLeft,
    iconRight,
    className,
    children,
    disabled,
    type = "button",
    ...rest
  },
  ref,
) {
  const classes = cn(BASE, VARIANTS[variant], SIZES[size], fullWidth && "w-full", className);

  const body = (
    <>
      {loading ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : iconLeft}
      {children}
      {!loading && iconRight}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes} {...(rest as unknown as AnchorHTMLAttributes<HTMLAnchorElement>)}>
        {body}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} className={classes} {...(rest as unknown as AnchorHTMLAttributes<HTMLAnchorElement>)}>
        {body}
      </a>
    );
  }

  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {body}
    </button>
  );
});

export default Button;
