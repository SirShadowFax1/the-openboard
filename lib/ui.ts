/** Join class names, skipping falsy values. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "paper" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

/*
 * Keycap buttons: a hard bottom edge you can press. On :active the cap travels down
 * into its own shadow, the way a real key does. Ghost buttons stay flat.
 */
const BUTTON_BASE =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-semibold " +
  "tracking-[-0.005em] transition-[transform,box-shadow,background-color,color] duration-[90ms] ease-out " +
  "disabled:pointer-events-none disabled:opacity-40 [&_svg]:shrink-0";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-signal text-white shadow-[0_3px_0_0_var(--color-signal-deep),inset_0_1px_0_rgb(255_255_255/0.22)] " +
    "hover:bg-[#f46a47] active:translate-y-[3px] active:shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]",
  paper:
    "bg-paper text-ink shadow-[0_3px_0_0_#9b9282,inset_0_1px_0_rgb(255_255_255/0.6)] " +
    "hover:bg-white active:translate-y-[3px] active:shadow-none",
  secondary:
    "border border-line-strong bg-raised text-fg shadow-[0_3px_0_0_#050506] " +
    "hover:bg-hover active:translate-y-[3px] active:shadow-none",
  ghost: "text-fg-2 hover:bg-white/[0.05] hover:text-fg",
  danger:
    "border border-signal/60 bg-signal/10 text-signal shadow-[0_3px_0_0_rgb(163_52_26/0.6)] " +
    "hover:bg-signal/20 active:translate-y-[3px] active:shadow-none",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-[0.8125rem]",
  md: "h-11 px-5 text-sm",
  lg: "h-[3.25rem] px-7 text-[0.9375rem]",
};

/** Class names for a button, or a link styled as one. */
export function button({
  variant = "primary",
  size = "md",
  block = false,
}: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean } = {}): string {
  return cx(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], block && "w-full");
}

/** Standard page gutter and max width. */
export const CONTAINER = "mx-auto w-full max-w-[84rem] px-5 lg:px-8";
