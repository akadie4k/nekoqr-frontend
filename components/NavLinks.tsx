"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearSession, useSession } from "@/lib/auth";
import { LinkIcon, ListIcon, LoginIcon, LogoutIcon, UserIcon } from "./icons";

const ITEMS = [
  { href: "/", long: "ย่อลิงก์", short: "ย่อ", Icon: LinkIcon, match: (p: string) => p === "/" },
  {
    href: "/links",
    long: "ลิงก์ของฉัน",
    short: "ลิงก์",
    Icon: ListIcon,
    match: (p: string) => p.startsWith("/links"),
  },
];

const PILL =
  "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[0.95rem] font-semibold text-ink-soft no-underline transition-colors hover:bg-surface-2 hover:text-ink aria-[current=page]:bg-orange aria-[current=page]:text-on-orange md:px-3.5";

function Account({ pathname }: { pathname: string | null }) {
  const session = useSession();
  const router = useRouter();

  if (!session) {
    const onAuthPage = pathname === "/login" || pathname === "/register";
    return (
      <Link href="/login" aria-current={onAuthPage ? "page" : undefined} className={PILL}>
        <LoginIcon size={16} />
        <span className="hidden md:inline">เข้าสู่ระบบ</span>
      </Link>
    );
  }

  return (
    <>
      <span
        className="hidden max-w-[140px] items-center gap-1.5 truncate px-2 text-[0.92rem] font-semibold text-ink md:inline-flex"
        title={session.username}
      >
        <UserIcon size={14} className="shrink-0 text-orange-text" />
        <span className="truncate">{session.username}</span>
      </span>
      <button
        type="button"
        className={`${PILL} cursor-pointer`}
        onClick={() => {
          clearSession();
          router.push("/");
        }}
        aria-label="ออกจากระบบ"
        title="ออกจากระบบ"
      >
        <LogoutIcon size={16} />
        <span className="hidden md:inline">ออก</span>
      </button>
    </>
  );
}

function Items({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="เมนูหลัก"
      className="flex min-w-0 items-center gap-0.5 rounded-full border border-line bg-surface p-1 shadow-sm md:gap-1"
    >
      {ITEMS.map(({ href, long, short, Icon, match }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname && match(pathname) ? "page" : undefined}
          className={PILL}
        >
          <Icon size={16} />
          <span className="hidden md:inline">{long}</span>
          <span className="md:hidden">{short}</span>
        </Link>
      ))}
      <span className="mx-0.5 h-6 w-px shrink-0 bg-line" aria-hidden="true" />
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
