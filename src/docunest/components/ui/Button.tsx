"use client";

import { forwardRef } from "react";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and blocks clicks. The label stays visible. */
  loading?: boolean;
  fullWidth?: boolean;
  children?: ReactNode;
};

type ButtonAsButton = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof CommonProps> & { href?: undefined };
type ButtonAsLink = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof CommonProps> & { href: string };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

const BASE =
  "inline-flex items-center justify-center gap-2 font-extrabold rounded-md border-2 border-transparent select-none transition " +
  "active:translate-y-px aria-disabled:opacity-40 aria-disabled:pointer-events-none " +
  "disabled:opacity-40 disabled:cursor-not-allowed disabled:active:translate-y-0";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-charcoal text-cream shadow-sm enabled:hover:bg-charcoal/90 enabled:hover:-translate-y-0.5",
  secondary: "bg-sky text-charcoal shadow-sm enabled:hover:bg-sky-strong enabled:hover:-translate-y-0.5",
  ghost: "bg-white text-charcoal border-line enabled:hover:bg-sky/60",
  danger: "bg-danger text-white shadow-sm enabled:hover:bg-danger-strong enabled:hover:-translate-y-0.5",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs min-h-11",
  md: "px-4 py-2.5 text-sm min-h-11",
  lg: "px-6 py-4 text-base min-h-12",
};

/** Class string for places that need button looks on a non-button element. */
export function buttonClasses({
  variant = "primary",
  size = "md",
  fullWidth = false,
}: Pick<CommonProps, "variant" | "size" | "fullWidth"> = {}) {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]}${fullWidth ? " w-full" : ""}`;
}

/** Look for choice buttons (one option selected, the rest not): selected = secondary, others = ghost. */
export function segmentClasses(selected: boolean, size: ButtonSize = "md") {
  return buttonClasses({ variant: selected ? "secondary" : "ghost", size });
}

function Spinner() {
  return (
    <span
      className="inline-block h-4 w-4 rounded-pill border-2 border-current border-t-transparent animate-spin"
      aria-hidden="true"
    />
  );
}

const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading = false, fullWidth = false, className = "", children, ...rest },
  ref
) {
  const classes = `${buttonClasses({ variant, size, fullWidth })} ${className}`.trim();

  if ("href" in rest && rest.href !== undefined) {
    const { href, ...anchorRest } = rest as AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };
    return (
      <a
        ref={ref as React.Ref<HTMLAnchorElement>}
        href={href}
        className={classes}
        aria-busy={loading || undefined}
        {...anchorRest}
      >
        {loading && <Spinner />}
        {children}
      </a>
    );
  }

  const { disabled, type = "button", ...buttonRest } = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button
      ref={ref as React.Ref<HTMLButtonElement>}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes}
      {...buttonRest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
});

export default Button;
