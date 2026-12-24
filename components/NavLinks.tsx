"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearSession, useSession } from "@/lib/auth";
import { LogoutIcon } from "./icons";
import { cx } from "./ui";

const ITEMS = [
  // the logo already links home, so phones skip this one
  { href: "/", label: "ย่อลิงก์", cls: "max-md:hidden", match: (p: string) => p === "/" },
  { href: "/links", label: "ลิงก์ของฉัน", cls: "", match: (p: string) => p.startsWith("/links") },
];

const TEXT_LINK =
  "inline-flex min-h-11 items-center font-medium text-ink-soft no-underline transition-colors hover:text-ink aria-[current=page]:text-ink";

const PILL =
  "inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-raised px-[18px] font-medium text-ink no-underline transition-colors hover:border-line-strong";

function Account({ pathname }: { pathname: string | null }) {
  const session = useSession();
  const router = useRouter();

  if (!session) {
    const onAuthPage = pathname === "/login" || pathname === "/register";
    return (
      <Link href="/login" aria-current={onAuthPage ? "page" : undefined} className={PILL}>
        เข้าสู่ระบบ
      </Link>
    );
  }

  return (
    <>
      <span className="max-w-[140px] truncate font-medium text-ink-soft max-md:hidden" title={session.username}>
        {session.username}
      </span>
      <button
        type="button"
        className={cx(PILL, "max-md:w-11 max-md:px-0")}
        onClick={() => {
          clearSession();
          router.push("/");
        }}
        aria-label="ออกจากระบบ"
        title="ออกจากระบบ"
      >
        <span className="md:hidden">
          <LogoutIcon size={16} />
        </span>
        <span className="max-md:hidden">ออกจากระบบ</span>
      </button>
    </>
  );
}

function Items({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="เมนูหลัก"
      className="flex min-w-0 items-center gap-4 text-[0.95rem] whitespace-nowrap md:gap-8"
    >
      {ITEMS.map(({ href, label, cls, match }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname && match(pathname) ? "page" : undefined}
          className={cx(TEXT_LINK, cls)}
        >
          {label}
        </Link>
      ))}
      <Account pathname={pathname} />
    </nav>
  );
}

function WithPathname() {
  return <Items pathname={usePathname()} />;
}

/** pass `pathname={null}` for the static (Suspense fallback) version */
export function NavLinks(props: { pathname?: string | null }) {
  if ("pathname" in props) return <Items pathname={props.pathname ?? null} />;
  return <WithPathname />;
}
