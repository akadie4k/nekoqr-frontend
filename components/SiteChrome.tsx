import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "./Cat";
import { NavLinks } from "./NavLinks";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 h-[76px] bg-bg">
      <div className="mx-auto flex h-full w-[min(100%-32px,1120px)] items-center justify-between gap-3">
        <Link
          href="/"
          aria-label="NekoQR หน้าแรก"
          className="group inline-flex min-h-11 shrink-0 items-center gap-2.5 font-display text-[1.35rem] leading-none font-bold no-underline"
        >
          <Logo className="w-[38px] transition-transform duration-300 ease-spring group-hover:-rotate-8 group-hover:scale-105" />
          {/* brand text hides on very narrow phones so the menu still fits */}
          <span className="max-[379px]:sr-only">nekoqr</span>
        </Link>
        <Suspense fallback={<NavLinks pathname={null} />}>
          <NavLinks />
        </Suspense>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="text-sm text-ink-soft">
      <div className="mx-auto w-[min(100%-32px,1120px)] border-t border-line py-6">
        NekoQR ย่อลิงก์ด้วยอุ้งเท้าน้องแมวส้ม
      </div>
    </footer>
  );
}
