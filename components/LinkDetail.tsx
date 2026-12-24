"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ApiError, errorMessage, getLink, type LinkResponse } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { formatDateTime, formatNumber, linkStatus, prettyUrl } from "@/lib/format";
import { CopyButton, ShareButtons } from "./actions";
import { CatFace } from "./Cat";
import { DeactivateButton } from "./DeactivateButton";
import { RefreshIcon } from "./icons";
import { QrCard } from "./QrCard";
import { StatusText } from "./StatusText";
import { btn, cardClass, cx, InfoRow, Skeleton } from "./ui";

type State =
  | { key: string; at: number; link: LinkResponse }
  | { key: string; at: number; notFound: true }
  | { key: string; at: number; needLogin: true }
  | { key: string; at: number; error: string };

function StateCard({ title, body, alert, children }: { title: string; body: ReactNode; alert?: boolean; children: ReactNode }) {
  return (
    <div role={alert ? "alert" : undefined} className={cx(cardClass, "mt-2 grid justify-items-center gap-2.5 px-5 pt-10 pb-11 text-center")}>
      <CatFace mood="sad" className="mb-1.5 w-[150px]" />
      <h1 className="text-[1.45rem] leading-normal font-semibold">{title}</h1>
      <p className="max-w-[420px] text-ink-soft">{body}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2.5">{children}</div>
    </div>
  );
}

export function LinkDetail({ shortCode }: { shortCode: string }) {
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<State | null>(null);
  const session = useSession();
  // refetch when the user logs in / out
  const key = `${shortCode}:${reloadKey}:${session?.token ?? ""}`;
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let ignore = false;
    getLink(shortCode)
      .then((link) => {
        if (!ignore) setState({ key, at: Date.now(), link });
      })
      .catch((err) => {
        if (ignore) return;
        if (err instanceof ApiError && err.status === 404) setState({ key, at: Date.now(), notFound: true });
        else if (err instanceof ApiError && err.status === 401) setState({ key, at: Date.now(), needLogin: true });
        else setState({ key, at: Date.now(), error: errorMessage(err) });
      });
    return () => {
      ignore = true;
    };
  }, [shortCode, key]);

  // keep showing the previous data during a refresh
  if (!state || (state.key !== key && !("link" in state))) return <LinkDetailSkeleton />;

  if ("notFound" in state) {
    return (
      <StateCard
        title="ไม่พบลิงก์นี้"
        body={
          <>
            ไม่พบลิงก์ <span className="font-mono">{shortCode}</span> ในบัญชีของคุณ ลิงก์อาจไม่ถูกต้อง หรือเป็นลิงก์ของผู้ใช้อื่น
          </>
        }
      >
        <Link href="/links" className={btn("ghost")}>
          ดูลิงก์ทั้งหมด
        </Link>
        <Link href="/" className={btn("primary")}>
          ย่อลิงก์ใหม่
        </Link>
      </StateCard>
    );
  }

  if ("needLogin" in state) {
    return (
      <StateCard title="กรุณาเข้าสู่ระบบ" body="ต้องเข้าสู่ระบบก่อนจึงจะดูรายละเอียดลิงก์ของคุณได้">
        <Link href="/login" className={btn("primary")}>
          เข้าสู่ระบบ
        </Link>
      </StateCard>
    );
  }

  if ("error" in state) {
    return (
      <StateCard title="ไม่สามารถโหลดข้อมูลได้" body={state.error} alert>
        <button type="button" className={btn("primary")} onClick={reload}>
          <RefreshIcon size={16} />
          ลองอีกครั้ง
        </button>
      </StateCard>
    );
  }

  const { link, at } = state;
  const refreshing = state.key !== key;
  const status = linkStatus(link, at);

  return (
    <div className="mt-4 flex flex-col gap-x-20 gap-y-12 lg:flex-row lg:items-start xl:gap-x-24">
      <section className={cx("min-w-0 flex-1 transition-opacity", refreshing && "opacity-60")} aria-label="รายละเอียดลิงก์">
        <StatusText status={status} />
        <h1 className="mt-1 font-mono! text-[clamp(1.6rem,3.9vw,3rem)] leading-tight font-medium tracking-[-0.03em] break-all">
          {prettyUrl(link.shortUrl)}
        </h1>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <CopyButton text={link.shortUrl} variant="primary" label="คัดลอกลิงก์" />
          <a className={btn("ghost")} href={link.shortUrl} target="_blank" rel="noopener noreferrer">
            เปิดลิงก์
          </a>
        </div>

        <div className={cx(cardClass, "mt-9 flex flex-wrap items-center justify-between gap-4 px-7 py-6 sm:px-8")}>
          <p className="flex items-baseline gap-3.5">
            <span className="font-display text-[clamp(3rem,6vw,4.5rem)] leading-none font-semibold tabular-nums">
              {formatNumber(link.clickCount)}
            </span>
            <span className="text-lg text-ink-soft">คลิกทั้งหมด</span>
          </p>
          <button type="button" className={btn("ghost")} onClick={reload} disabled={refreshing}>
            {refreshing ? "กำลังอัปเดต…" : "อัปเดตยอดคลิก"}
          </button>
        </div>

        <dl className="mt-5">
          <InfoRow label="ลิงก์ต้นทาง">
            <a
              className="break-all text-ink underline-offset-4"
              href={link.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {link.originalUrl}
            </a>
          </InfoRow>
          <InfoRow label="สร้างเมื่อ">{formatDateTime(link.createdAt)}</InfoRow>
          <InfoRow label="หมดอายุ">{link.expiresAt ? formatDateTime(link.expiresAt) : "ไม่หมดอายุ"}</InfoRow>
          <InfoRow label="แชร์ไปที่" center>
            <ShareButtons url={link.shortUrl} />
          </InfoRow>
        </dl>

        {link.isActive && (
          <div className="mt-5">
            <DeactivateButton shortCode={link.shortCode} shortUrl={link.shortUrl} onDone={reload} />
          </div>
        )}
      </section>

      <QrCard
        shortCode={link.shortCode}
        status={status}
        expiresAt={link.expiresAt}
        className="mx-auto shrink-0 lg:w-[300px]"
      />
    </div>
  );
}

export function LinkDetailSkeleton() {
  return (
    <div className="mt-4 flex flex-col gap-x-20 gap-y-12 lg:flex-row lg:items-start xl:gap-x-24" aria-busy="true" aria-label="กำลังโหลด">
      <div className="grid min-w-0 flex-1 gap-6">
        <Skeleton className="h-14 w-[70%]" />
        <Skeleton className="h-12 w-[45%]" />
        <Skeleton className="h-[120px] rounded-[26px]" />
        <Skeleton className="h-[180px]" />
      </div>
      <Skeleton className="mx-auto h-[420px] w-full max-w-[330px] shrink-0 rounded-[26px] lg:w-[300px]" />
    </div>
  );
}
