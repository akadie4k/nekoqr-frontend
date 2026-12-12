/**
 * NekoQR's orange tabby mascot ("น้องส้ม").
 *
 * The drawings live as plain SVG files in /public:
 *   /logo.svg                 brand mark (header)
 *   /cats/neko-{mood}.svg     one file per mood (blink / ear wiggle are CSS inside the file)
 *   /cats/neko-paws.svg       front paws, drawn on top when the cat peeks over a card
 *
 * next/image serves .svg files as-is (no optimisation needed for vectors).
 */
import Image from "next/image";
import { cx } from "./ui";

export type CatMood = "idle" | "curious" | "happy" | "sad" | "sleepy";

export const CAT_MOODS: CatMood[] = ["idle", "curious", "happy", "sad", "sleepy"];

export function catSrc(mood: CatMood): string {
  return `/cats/neko-${mood}.svg`;
}

interface CatFaceProps {
  mood?: CatMood;
  /** show the two front paws (for peeking over a card edge) */
  paws?: boolean;
  className?: string;
  /** accessible name; without it the cat is decorative */
  title?: string;
}

export function CatFace({ mood = "idle", paws = false, className, title }: CatFaceProps) {
  const face = (
    <Image
      src={catSrc(mood)}
      alt={title ?? ""}
      width={200}
      height={160}
      draggable={false}
      className={cx("block h-auto w-full select-none", paws && "absolute inset-x-0 top-0")}
    />
  );

  return (
    <span
      aria-hidden={title ? undefined : true}
      className={cx(
        "relative block",
        paws && "aspect-[200/168]",
        mood === "happy" && "animate-hop motion-reduce:animate-none",
        className,
      )}
    >
      {face}
      {paws && (
        <Image
          src="/cats/neko-paws.svg"
          alt=""
          width={200}
          height={168}
          draggable={false}
          className="absolute inset-0 block h-full w-full select-none"
        />
      )}
    </span>
  );
}

/** The brand logo, loaded from /logo.svg. */
export function Logo({ className }: { className?: string }) {
  return (
    <Image
      src="/logo.svg"
      alt=""
      width={200}
      height={160}
      preload
      draggable={false}
      className={cx("block h-auto select-none", className)}
    />
  );
}
