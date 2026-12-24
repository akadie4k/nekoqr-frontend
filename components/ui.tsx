/**
 * Shared Tailwind class recipes + tiny UI components.
 * Use the class helpers on <Link>/<a>, or the components directly.
 */
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* ---------- button ---------- */

export type ButtonVariant = "primary" | "ghost" | "quiet" | "danger";

interface BtnOptions {
  size?: "md" | "lg" | "icon";
  /** green "copied!" state */
  done?: boolean;
  className?: string;
}

const BTN_BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[14px] border font-semibold leading-tight no-underline select-none cursor-pointer transition-colors duration-150 ease-out focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60";

const BTN_VARIANT: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-orange text-on-orange hover:not-disabled:bg-orange-strong",
  ghost: "border-line bg-raised font-medium text-ink hover:not-disabled:border-line-strong",
  quiet: "border-transparent bg-transparent text-ink-soft hover:not-disabled:bg-raised hover:not-disabled:text-ink",
  danger: "border-transparent bg-danger-fill text-on-danger hover:not-disabled:opacity-90",
};

const BTN_SIZE = {
  md: "min-h-12 px-5 text-[0.95rem]",
  lg: "min-h-16 px-9 text-lg",
  icon: "size-11 shrink-0 p-0",
};

const BTN_DONE: Partial<Record<ButtonVariant, string>> = {
  primary: "bg-success-soft! text-success!",
  ghost: "border-success! text-success!",
  quiet: "text-success!",
};

export function btn(variant: ButtonVariant = "ghost", { size = "md", done, className }: BtnOptions = {}) {
  return cx(BTN_BASE, BTN_VARIANT[variant], BTN_SIZE[size], done && (BTN_DONE[variant] ?? BTN_DONE.ghost), className);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, BtnOptions {
  variant?: ButtonVariant;
}

export function Button({ variant = "ghost", size, done, className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={btn(variant, { size, done, className })} {...rest} />;
}

/* ---------- surfaces ---------- */

export const cardClass = "relative rounded-[26px] border border-card-line bg-surface";

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx(cardClass, className)} {...rest} />;
}

export const containerClass = "mx-auto w-[min(100%-32px,1120px)]";

export function Container({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx(containerClass, className)} {...rest} />;
}

/* ---------- form ---------- */

export function inputClass({ large = false, className = "" } = {}) {
  return cx(
    // darker than the card it sits on, so it reads as a field without a heavy border
    "w-full rounded-[14px] border-2 border-transparent bg-bg px-4 text-ink transition-colors placeholder:text-ink-soft focus:border-orange focus:outline-none aria-invalid:border-danger",
    large ? "min-h-16 text-lg" : "min-h-[52px] text-base",
    className,
  );
}

/* ---------- feedback ---------- */

export function Alert({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="alert" className={cx("flex items-start gap-2.5 rounded-2xl bg-danger-soft px-4 py-3.5 font-medium text-danger", className)}>
      {children}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        "animate-shimmer rounded-[10px] bg-[length:200%_100%] bg-[linear-gradient(90deg,var(--c-muted-soft)_0%,color-mix(in_srgb,var(--c-muted-soft)_40%,var(--c-surface))_50%,var(--c-muted-soft)_100%)] motion-reduce:animate-none",
        className,
      )}
    />
  );
}

/** Classes for a native <dialog> (incl. its backdrop). */
export const dialogClass =
  "m-auto rounded-[26px] border border-line bg-surface p-0 text-ink open:animate-pop-in backdrop:bg-[rgb(20_12_7/0.7)]";

const QR_CORNERS = [
  "top-0 left-0 rounded-tl-2xl border-t-[3px] border-l-[3px]",
  "top-0 right-0 rounded-tr-2xl border-t-[3px] border-r-[3px]",
  "bottom-0 left-0 rounded-bl-2xl border-b-[3px] border-l-[3px]",
  "bottom-0 right-0 rounded-br-2xl border-b-[3px] border-r-[3px]",
];

/** QR code tile: scanner-style corners around a white card (white so codes always scan, even in dark mode). */
export function QrTile({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx("relative w-full p-3", className)}>
      {QR_CORNERS.map((corner) => (
        <span key={corner} aria-hidden="true" className={cx("pointer-events-none absolute size-7 border-orange", corner)} />
      ))}
      <div className="rounded-xl bg-white p-3.5">{children}</div>
    </div>
  );
}

/** One "label: value" line inside a <dl>, separated by hairlines. */
export function InfoRow({ label, children, center }: { label: string; children: ReactNode; center?: boolean }) {
  return (
    <div
      className={cx(
        "flex flex-wrap gap-x-6 gap-y-1 border-b border-line py-3.5 last:border-b-0",
        center && "items-center gap-y-2",
      )}
    >
      <dt className="w-24 shrink-0 text-ink-soft">{label}</dt>
      <dd className="m-0 min-w-0 flex-[1_1_220px]">{children}</dd>
    </div>
  );
}

/** The orange box that holds the short URL + copy button. */
export const shortBoxClass =
  "grid gap-3 rounded-3xl border-2 border-orange/55 bg-orange-tint p-3.5 min-[520px]:grid-cols-[1fr_auto] min-[520px]:items-center min-[520px]:py-2.5 min-[520px]:pr-2.5 min-[520px]:pl-[18px]";

export const shortUrlClass =
  "min-w-0 font-mono text-[clamp(1.05rem,3.6vw,1.3rem)] leading-snug font-semibold break-all no-underline hover:underline hover:underline-offset-4";
