"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ApiError, errorMessage, listLinks, type LinkPageResponse, type LinkResponse } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { formatDateTime, formatNumber, linkStatus, prettyUrl } from "@/lib/format";
import { CopyButton, DownloadQrButton, ShareButtons } from "./actions";
import { CatFace } from "./Cat";
import { DeactivateButton } from "./DeactivateButton";
import {
  AlertIcon,
  ChevronLeft,
  ChevronRight,
  QrIcon,
  RefreshIcon,
  XIcon,
} from "./icons";
import { QrCode, QrUnavailable } from "./QrCode";
import { StatusText } from "./StatusText";
import { btn, cardClass, containerClass, cx, dialogClass, Skeleton, QrTile } from "./ui";

const PAGE_SIZE = 10;

/**
 * Testing phase: the backend does not filter links by owner yet, so this page
 * lists every link in the system. Set to false once per-user links are live.
 */
const SHOW_TEST_NOTICE = true;

// one column template shared by the desktop header and rows
const COLS =
  "lg:grid-cols-[minmax(0,1fr)_80px_88px_156px_262px] lg:items-center lg:gap-4";

interface Loaded {
  key: string;
  /** when the data arrived — used for "expired" checks so render stays pure */
  at: number;
  /** last successful page (kept on error so the list doesn't vanish) */
  data?: LinkPageResponse;
  error?: string;
  /** backend said 401 → show the login prompt */
  needLogin?: boolean;
}

/** Page numbers with gaps: 0-based in/out, -1 = gap */
function pageWindow(current: number, total: number): number[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i);
  const pages = [...new Set([0, total - 1, current - 1, current, current + 1])]
    .filter((p) => p >= 0 && p < total)
    .sort((a, b) => a - b);
  const out: number[] = [];
  pages.forEach((p, i) => {
    if (i > 0 && p - pages[i - 1] > 1) out.push(-1);
    out.push(p);
  });
  return out;
}

export function LinksList() {
  const [page, setPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [qrLink, setQrLink] = useState<LinkResponse | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const session = useSession();
  // refetch when the user logs in / out
  const key = `${page}:${reloadKey}:${session?.token ?? ""}`;

  useEffect(() => {
    let ignore = false;
    listLinks(page, PAGE_SIZE)
      .then((data) => {
        if (ignore) return;
        // if the current page became empty (e.g. after changes), step back
        if (data.content.length === 0 && page > 0 && data.totalPages > 0) {
          setPage(Math.min(page - 1, data.totalPages - 1));
          return;
        }
        setLoaded({ key, at: Date.now(), data });
      })
      .catch((err) => {
        if (ignore) return;
        if (err instanceof ApiError && err.status === 401) {
          setLoaded({ key, at: Date.now(), needLogin: true });
          return;
        }
        setLoaded((prev) => ({ key, at: prev?.at ?? Date.now(), data: prev?.data, error: errorMessage(err) }));
      });
    return () => {
      ignore = true;
    };
  }, [page, key]);

  const loading = !loaded || loaded.key !== key;
  const data = loaded?.data;
  const reload = () => setReloadKey((k) => k + 1);

  function goTo(p: number) {
    setPage(p);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openQr(link: LinkResponse) {
    setQrLink(link);
    dialogRef.current?.showModal();
  }

  const totalPages = Math.max(1, data?.totalPages ?? 1);
  // status of the link shown in the QR dialog (same "now" as the list rows)
  const qrStatus = qrLink && loaded ? linkStatus(qrLink, loaded.at) : "active";

  return (
    <div className={containerClass}>
      <div ref={topRef} className="flex flex-wrap items-end justify-between gap-4 pt-10 pb-7 lg:pt-14">
        <div>
          <h1 className="text-[clamp(2rem,4vw,2.9rem)] leading-normal font-semibold">ลิงก์ของฉัน</h1>
          <p className="mt-1 text-ink-soft" aria-live="polite">
            {data
              ? `ทั้งหมด ${formatNumber(data.totalElements)} ลิงก์`
              : loaded?.needLogin
                ? "ยังไม่ได้เข้าสู่ระบบ"
                : "กำลังโหลดรายการลิงก์…"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" className={btn("ghost")} onClick={reload} disabled={loading}>
            <RefreshIcon size={16} spin={loading} />
            รีเฟรช
          </button>
          <Link href="/" className={btn("primary")}>
            ย่อลิงก์ใหม่
          </Link>
        </div>
      </div>

      {SHOW_TEST_NOTICE && (
        <p role="note" className="mb-7 rounded-[14px] bg-surface px-5 py-3.5 text-[0.95rem] text-ink-soft">
          <strong className="font-semibold text-ink">อยู่ในช่วงทดสอบระบบ</strong> หน้านี้จึงแสดงลิงก์ทั้งหมดในระบบ
          เมื่อเปิดใช้งานจริงจะแสดงเฉพาะลิงก์ของบัญชีที่เข้าสู่ระบบอยู่
        </p>
      )}

      <div className={cx(cardClass, "overflow-hidden")} aria-busy={loading}>
        {loaded?.needLogin ? (
          <EmptyState mood="sleepy" title="กรุณาเข้าสู่ระบบ" body="เข้าสู่ระบบเพื่อดูลิงก์ทั้งหมดที่คุณสร้างไว้ พร้อมยอดคลิกของแต่ละลิงก์">
            <Link href="/login" className={btn("primary")}>
              เข้าสู่ระบบ
            </Link>
            <Link href="/register" className={btn("ghost")}>
              สมัครสมาชิก
            </Link>
          </EmptyState>
        ) : loaded?.error && !data ? (
          <EmptyState mood="sad" title="ไม่สามารถโหลดรายการลิงก์ได้" body={loaded.error} alert>
            <button type="button" className={btn("primary")} onClick={reload}>
              <RefreshIcon size={16} />
              ลองอีกครั้ง
            </button>
          </EmptyState>
        ) : !data ? (
          <SkeletonRows />
        ) : data.content.length === 0 ? (
          <EmptyState mood="sleepy" title="ยังไม่มีลิงก์เลย" body="เริ่มต้นสร้างลิงก์สั้นลิงก์แรกของคุณได้ที่หน้าแรก">
            <Link href="/" className={btn("primary")}>
              ย่อลิงก์แรก
            </Link>
          </EmptyState>
        ) : (
          <>
            {loaded?.error && (
              <div role="alert" className="m-4 flex items-start gap-2.5 rounded-[14px] bg-danger-soft px-4 py-3 font-medium text-danger">
                <AlertIcon size={16} className="mt-1 shrink-0" />
                {loaded.error}
              </div>
            )}

            <div aria-hidden="true" className={`hidden border-b border-line px-8 pt-5 pb-3 text-sm text-ink-soft lg:grid ${COLS}`}>
              <span>ลิงก์</span>
              <span>คลิก</span>
              <span>สถานะ</span>
              <span>หมดอายุ</span>
              <span />
            </div>

            <ul
              className={`m-0 list-none divide-y divide-line p-0 transition-opacity ${loading ? "opacity-55" : ""}`}
            >
              {data.content.map((link) => (
                <LinkRow key={link.shortCode} link={link} now={loaded.at} onQr={openQr} onChanged={reload} />
              ))}
            </ul>

            {totalPages > 1 && (
              <nav className="flex items-center justify-between gap-3 border-t border-line px-5 py-4 lg:px-8" aria-label="เปลี่ยนหน้า">
                <button
                  type="button"
                  className={btn("ghost")}
                  onClick={() => goTo(page - 1)}
                  disabled={page <= 0 || loading}
                >
                  <ChevronLeft size={14} />
                  <span className="max-[379px]:sr-only">ก่อนหน้า</span>
                </button>
                <span className="text-sm whitespace-nowrap text-muted sm:hidden">
                  หน้า {page + 1} / {totalPages}
                </span>
                <div className="hidden gap-1.5 sm:flex">
                  {pageWindow(page, totalPages).map((p, i) =>
                    p === -1 ? (
                      <span key={`gap-${i}`} className="grid min-w-6 place-items-center text-muted" aria-hidden="true">
                        …
                      </span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        aria-current={p === page ? "page" : undefined}
                        aria-label={`หน้า ${p + 1}`}
                        onClick={() => goTo(p)}
                        disabled={loading && p !== page}
                        className="size-11 cursor-pointer rounded-[14px] font-medium tabular-nums hover:bg-raised aria-[current=page]:bg-orange aria-[current=page]:text-on-orange"
                      >
                        {p + 1}
                      </button>
                    ),
                  )}
                </div>
                <button
                  type="button"
                  className={btn("ghost")}
                  onClick={() => goTo(page + 1)}
                  disabled={page >= totalPages - 1 || loading}
                >
                  <span className="max-[379px]:sr-only">ถัดไป</span>
                  <ChevronRight size={14} />
                </button>
              </nav>
            )}
          </>
        )}
      </div>

      <dialog
        ref={dialogRef}
        className={cx(dialogClass, "w-[min(100%-32px,380px)]")}
        aria-labelledby="qr-dialog-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        onClose={() => setQrLink(null)}
      >
        {qrLink && (
          <div className="grid justify-items-center gap-3.5 p-6">
            <div className="flex w-full items-center justify-between gap-3">
              <h2 id="qr-dialog-title" className="truncate font-mono! text-lg font-medium">
                {prettyUrl(qrLink.shortUrl)}
              </h2>
              <button
                type="button"
                className={btn("quiet", { size: "icon" })}
                aria-label="ปิด"
                onClick={() => dialogRef.current?.close()}
              >
                <XIcon size={16} />
              </button>
            </div>
            {qrStatus === "active" ? (
              <>
                <QrTile className="max-w-[260px]">
                  <QrCode shortCode={qrLink.shortCode} className="h-auto w-full rounded-lg" />
                </QrTile>
                <CopyButton text={qrLink.shortUrl} label="คัดลอกลิงก์" />
                <DownloadQrButton shortCode={qrLink.shortCode} filename={`nekoqr-${qrLink.shortCode}`} />
                <ShareButtons url={qrLink.shortUrl} />
              </>
            ) : (
              <>
                <QrUnavailable status={qrStatus} expiresAt={qrLink.expiresAt} />
                <button type="button" className={btn("ghost", { className: "w-full" })} onClick={() => dialogRef.current?.close()}>
                  ปิด
                </button>
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}

function LinkRow({
  link,
  now,
  onQr,
  onChanged,
}: {
  link: LinkResponse;
  now: number;
  onQr: (l: LinkResponse) => void;
  onChanged: () => void;
}) {
  const status = linkStatus(link, now);
  const detailHref = `/links/${encodeURIComponent(link.shortCode)}`;
  return (
    <li
      className={`grid grid-cols-[1fr_auto] gap-x-4 gap-y-3 px-5 py-5 transition-colors [grid-template-areas:'link_status'_'stats_stats'_'acts_acts'] lg:px-8 lg:py-4 lg:[grid-template-areas:none] lg:hover:bg-raised/45 ${COLS}`}
    >
      <div className="min-w-0 [grid-area:link] lg:order-1 lg:[grid-area:auto]">
        <Link
          href={detailHref}
          className={cx(
            "block truncate font-mono text-[1.05rem] font-medium no-underline hover:underline hover:underline-offset-4",
            status === "active" ? "text-orange-text" : "text-ink-soft",
          )}
        >
          {link.shortCode}
        </Link>
        <a
          className="block truncate text-sm text-ink-soft no-underline hover:text-ink hover:underline"
          href={link.originalUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={link.originalUrl}
        >
          {link.originalUrl}
        </a>
      </div>

      <div className="[grid-area:status] lg:order-3 lg:[grid-area:auto]">
        <StatusText status={status} />
      </div>

      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[0.95rem] [grid-area:stats] lg:contents">
        <span className="lg:order-2">
          <span className="text-xl font-semibold tabular-nums">{formatNumber(link.clickCount)}</span>{" "}
          <span className="text-ink-soft lg:sr-only">คลิก</span>
        </span>
        <span className="lg:order-4">
          {link.expiresAt ? (
            <>
              <span className="text-ink-soft lg:sr-only">หมดอายุ</span> {formatDateTime(link.expiresAt)}
            </>
          ) : (
            "ไม่หมดอายุ"
          )}
        </span>
      </div>

      <div className="flex items-center [grid-area:acts] max-lg:-mb-2 lg:order-5 lg:[grid-area:auto]">
        <Link
          href={detailHref}
          className="mr-auto inline-flex min-h-11 items-center text-[0.95rem] font-medium whitespace-nowrap text-orange-text no-underline hover:underline hover:underline-offset-4 lg:mr-3.5"
          aria-label={`ดูรายละเอียดของ ${prettyUrl(link.shortUrl)}`}
        >
          ดูรายละเอียด
        </Link>
        <CopyButton text={link.shortUrl} variant="icon" label="คัดลอกลิงก์" />
        <button
          type="button"
          className={btn("quiet", { size: "icon" })}
          onClick={() => onQr(link)}
          aria-label={`ดู QR code ของ ${prettyUrl(link.shortUrl)}`}
          title="QR code"
        >
          <QrIcon size={16} />
        </button>
        {link.isActive && (
          <DeactivateButton shortCode={link.shortCode} shortUrl={link.shortUrl} variant="icon" onDone={onChanged} />
        )}
      </div>
    </li>
  );
}

function EmptyState({
  mood,
  title,
  body,
  alert,
  children,
}: {
  mood: "sad" | "sleepy";
  title: string;
  body: string;
  alert?: boolean;
  children: ReactNode;
}) {
  return (
    <div role={alert ? "alert" : undefined} className="grid justify-items-center gap-2.5 px-5 pt-10 pb-11 text-center">
      <CatFace mood={mood} className="mb-1.5 w-[150px]" />
      <h2 className="text-[1.35rem] leading-normal font-semibold">{title}</h2>
      <p className="max-w-[420px] text-ink-soft">{body}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2.5">{children}</div>
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="divide-y divide-line" aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="grid gap-2.5 px-5 py-5 lg:px-8">
          <Skeleton className="h-[18px] w-2/5" />
          <Skeleton className="h-3.5 w-[85%]" />
        </div>
      ))}
    </div>
  );
}
