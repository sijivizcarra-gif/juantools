import type { HTMLAttributes, ReactNode } from "react";

type CardTone = "white" | "soft" | "glass";
type CardPadding = "none" | "sm" | "md" | "lg";

export type CardProps = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  /** HTML tag to render. Use "button" for a clickable tile. */
  as?: "div" | "section" | "li" | "article" | "button" | "details";
  tone?: CardTone;
  padding?: CardPadding;
  /** Cards use the large radius; small rows inside a card use "md". */
  radius?: "lg" | "md";
  /** No shadow for flat rows inside another card. */
  flat?: boolean;
  /** Shadow size. Default "md". "sm" lifts to "md" on hover when interactive. */
  shadow?: "sm" | "md";
  /** Adds hover lift, press and focus styles (use with as="button"). */
  interactive?: boolean;
  selected?: boolean;
  disabled?: boolean;
  /** Only for as="details". */
  open?: boolean;
  type?: "button" | "submit";
  children?: ReactNode;
};

const TONES: Record<CardTone, string> = {
  white: "bg-white",
  soft: "bg-cream",
  glass: "bg-white/80",
};
const PADDING: Record<CardPadding, string> = {
  none: "",
  sm: "p-3",
  md: "p-4",
  lg: "p-5",
};

export default function Card({
  as = "div",
  tone = "white",
  padding = "md",
  radius = "lg",
  flat = false,
  shadow = "md",
  interactive = false,
  selected = false,
  className = "",
  children,
  ...rest
}: CardProps) {
  const Tag = as as React.ElementType;
  const lifted = interactive && selected;
  const shadowClass = flat ? "" : lifted || shadow === "md" ? "shadow-md" : "shadow-sm";
  const classes = [
    radius === "lg" ? "rounded-lg" : "rounded-md",
    lifted ? "bg-sky" : TONES[tone],
    PADDING[padding],
    shadowClass,
    interactive && !flat && !lifted && shadow === "sm" ? "enabled:hover:shadow-md" : "",
    interactive
      ? "text-left border-2 transition active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed enabled:hover:-translate-y-0.5 " +
        (selected ? "border-charcoal/30 -translate-y-0.5" : "border-transparent enabled:hover:border-line")
      : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  );
}
