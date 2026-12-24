"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { preload } from "react-dom";
import { ApiError, createLink, errorMessage, type LinkResponse } from "@/lib/api";
import {
  ALIAS_MAX,
  ALIAS_PATTERN,
  formatDateTime,
  normalizeUrl,
  prettyUrl,
  toLocalDateTime,
} from "@/lib/format";
import { useSession } from "@/lib/auth";
import { CopyButton, DownloadQrButton, ShareButtons } from "./actions";
import { CAT_MOODS, CatFace, catSrc, type CatMood } from "./Cat";
import {
  AlertIcon,
  ChartIcon,
  ChevronDown,
  ExternalIcon,
  PlusIcon,
} from "./icons";
import { QrCode } from "./QrCode";
import { btn, cardClass, cx, inputClass, shortBoxClass, shortUrlClass, QrTile } from "./ui";

type Expiry = "never" | "1d" | "7d" | "30d" | "custom";

const EXPIRY_OPTIONS: { value: Expiry; label: string }[] = [
  { value: "never", label: "ไม่หมดอายุ" },
  { value: "1d", label: "1 วัน" },
  { value: "7d", label: "7 วัน" },
  { value: "30d", label: "30 วัน" },
  { value: "custom", label: "กำหนดเอง" },
];

const DAY = 24 * 60 * 60 * 1000;
const BAD_URL = "รูปแบบลิงก์ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง (ตัวอย่าง: https://example.com)";

interface Errors {
  url?: string;
  alias?: string;
  expiry?: string;
}

function resolveExpiry(preset: Expiry, custom: string): { value?: string; error?: string } {
  const now = Date.now();
  const days = { "1d": 1, "7d": 7, "30d": 30 } as const;
  if (preset === "never") return {};
  if (preset !== "custom") return { value: toLocalDateTime(new Date(now + days[preset] * DAY)) };
  if (!custom) return { error: "กรุณาเลือกวันและเวลาหมดอายุ" };
  const d = new Date(custom); // datetime-local is already local time
  if (Number.isNaN(d.getTime())) return { error: "รูปแบบวันที่ไม่ถูกต้อง" };
  if (d.getTime() <= now) return { error: "วันหมดอายุต้องเป็นเวลาในอนาคต" };
  return { value: toLocalDateTime(d) };
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="flex items-start gap-1.5 text-sm font-medium text-danger">
      <AlertIcon size={14} className="mt-1 shrink-0" />
      {children}
    </p>
  );
}

/** `intro` is the page heading; it makes room for the result once a link is created. */
export function ShortenPanel({ intro }: { intro: ReactNode }) {
  // warm the browser cache so the cat can switch moods without a flash
  CAT_MOODS.forEach((m) => preload(catSrc(m), { as: "image" }));

  const ids = useId();
  const session = useSession();
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [expiry, setExpiry] = useState<Expiry>("never");
  const [customExpiry, setCustomExpiry] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<LinkResponse | null>(null);

  const urlRef = useRef<HTMLInputElement>(null);
  const aliasRef = useRef<HTMLInputElement>(null);
  const customRef = useRef<HTMLInputElement>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (result) resultHeadingRef.current?.focus();
  }, [result]);

  const hasErrors = Boolean(serverError || errors.url || errors.alias || errors.expiry);
  const mood: CatMood = result ? "happy" : hasErrors ? "sad" : url.trim() ? "curious" : "idle";

  function focusFirst(next: Errors) {
    if (next.url) urlRef.current?.focus();
    else if (next.alias) {
      setShowMore(true);
      requestAnimationFrame(() => aliasRef.current?.focus());
    } else if (next.expiry) {
      setShowMore(true);
      requestAnimationFrame(() => customRef.current?.focus());
    }
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setServerError(null);

    const next: Errors = {};
    const normalized = normalizeUrl(url);
    if (!url.trim()) next.url = "กรุณาระบุลิงก์ที่ต้องการย่อ";
    else if (!normalized) next.url = BAD_URL;
    const a = alias.trim();
    if (a && !ALIAS_PATTERN.test(a)) next.alias = "ชื่อลิงก์ต้องมี 3–16 ตัวอักษร และใช้ได้เฉพาะ a–z, A–Z, 0–9, - และ _";
    const exp = resolveExpiry(expiry, customExpiry);
    if (exp.error) next.expiry = exp.error;

    setErrors(next);
    if (!normalized || next.alias || next.expiry) {
      focusFirst(next);
      return;
    }

    setSubmitting(true);
    createLink({
      originalUrl: normalized,
      ...(a ? { customAlias: a } : {}),
      ...(exp.value ? { expiresAt: exp.value } : {}),
    })
      .then((res) => {
        setResult(res);
        setUrl("");
        setAlias("");
        setExpiry("never");
        setCustomExpiry("");
        setShowMore(false);
      })
      .catch((err) => {
        // Map backend fieldErrors back onto the inputs
        if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
          const fe = err.fieldErrors;
          const mapped: Errors = {
            url: fe.originalUrl,
            alias: fe.customAlias,
            expiry: fe.expiresAt,
          };
          setErrors(mapped);
          focusFirst(mapped);
          if (!mapped.url && !mapped.alias && !mapped.expiry) setServerError(err.message);
        } else if (err instanceof ApiError && err.status === 409) {
          const mapped = { alias: err.message };
          setErrors(mapped);
          focusFirst(mapped);
        } else {
          setServerError(errorMessage(err));
        }
      })
      .finally(() => setSubmitting(false));
  }

  function reset() {
    setResult(null);
    setErrors({});
    setServerError(null);
    requestAnimationFrame(() => urlRef.current?.focus());
  }

  const urlErrId = `${ids}-url-err`;
  const aliasErrId = `${ids}-alias-err`;
  const aliasHintId = `${ids}-alias-hint`;
  const expiryErrId = `${ids}-exp-err`;

  return (
    <>
      {!result && intro}
      <div className="relative mt-[132px] md:mt-[84px]">
        {!result && <ResultPreview />}
        <div className="pointer-events-none absolute right-6 bottom-[calc(100%-22px)] z-20 w-[clamp(132px,15vw,188px)] md:right-[196px]">
          <CatFace
            mood={mood}
            paws
            className={`transition-transform duration-400 ease-spring ${mood === "curious" ? "-translate-y-1.5 -rotate-3" : ""}`}
          />
        </div>

        {result ? (
          <div className={cx(cardClass, "z-10 px-[18px] pt-6 pb-5 sm:px-8 sm:pt-8 sm:pb-7")}>
          <div className="grid animate-pop-in gap-6 md:grid-cols-[1fr_230px] md:items-start">
            <div className="min-w-0">
              <h2
                ref={resultHeadingRef}
                tabIndex={-1}
                className="text-2xl font-bold focus:outline-none"
              >
                สร้างลิงก์สั้นเรียบร้อยแล้ว
              </h2>
              <p className="mt-1 text-ink-soft">คัดลอกลิงก์หรือสแกน QR code เพื่อใช้งานได้ทันที</p>

              <div className={cx(shortBoxClass, "mt-4")}>
                <a
                  className={shortUrlClass}
                  href={result.shortUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {prettyUrl(result.shortUrl)}
                </a>
                <CopyButton text={result.shortUrl} variant="primary" label="คัดลอกลิงก์" />
              </div>

              <dl className="mt-4 grid gap-2.5">
                <div className="grid gap-0.5 min-[520px]:grid-cols-[110px_1fr] min-[520px]:gap-3">
                  <dt className="text-sm text-muted">ลิงก์ต้นทาง</dt>
                  <dd className="line-clamp-2 min-w-0 break-all" title={result.originalUrl}>
                    {result.originalUrl}
                  </dd>
                </div>
                <div className="grid gap-0.5 min-[520px]:grid-cols-[110px_1fr] min-[520px]:gap-3">
                  <dt className="text-sm text-muted">หมดอายุ</dt>
                  <dd>{result.expiresAt ? formatDateTime(result.expiresAt) : "ไม่มีวันหมดอายุ"}</dd>
                </div>
              </dl>

              {!session && (
                <p className="mt-4 rounded-2xl bg-surface-2 px-4 py-3 text-sm text-ink-soft">
                  ลิงก์นี้สร้างแบบไม่ได้เข้าสู่ระบบ จึงดูสถิติหรือปิดใช้งานภายหลังไม่ได้{" "}
                  <Link href="/login" className="font-semibold text-orange-text">
                    เข้าสู่ระบบ
                  </Link>{" "}
                  ก่อนสร้างลิงก์ครั้งถัดไปเพื่อเก็บไว้ใน &quot;ลิงก์ของฉัน&quot;
                </p>
              )}

              <div className="mt-5">
                <ShareButtons url={result.shortUrl} />
              </div>

              <div className="mt-5 flex flex-wrap gap-2.5">
                <a className={btn("ghost")} href={result.shortUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalIcon size={16} />
                  เปิดลิงก์
                </a>
                {session && (
                  <Link className={btn("ghost")} href={`/links/${encodeURIComponent(result.shortCode)}`}>
                    <ChartIcon size={16} />
                    ดูสถิติ
                  </Link>
                )}
                <button type="button" className={btn("quiet")} onClick={reset}>
                  <PlusIcon size={16} />
                  ย่อลิงก์ใหม่
                </button>
              </div>
            </div>

            <div className="grid justify-items-center gap-3">
              <QrTile className="max-w-[240px]">
                <QrCode shortCode={result.shortCode} className="h-auto w-full rounded-lg" />
              </QrTile>
              <DownloadQrButton shortCode={result.shortCode} filename={`nekoqr-${result.shortCode}`} />
            </div>
          </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate>
            <div className={cx(cardClass, "z-10 p-3.5")}>
              <label className="sr-only" htmlFor={`${ids}-url`}>
                ลิงก์ที่อยากย่อ
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  ref={urlRef}
                  id={`${ids}-url`}
                  className={inputClass({ large: true, className: "min-w-0 flex-1" })}
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  autoCapitalize="off"
                  spellCheck={false}
                  maxLength={2048}
                  placeholder="วางลิงก์ยาวๆ ที่นี่"
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    if (errors.url) setErrors((p) => ({ ...p, url: undefined }));
                  }}
                  onBlur={() => {
                    if (url.trim() && !normalizeUrl(url)) setErrors((p) => ({ ...p, url: BAD_URL }));
                  }}
                  aria-invalid={errors.url ? true : undefined}
                  aria-describedby={errors.url ? urlErrId : undefined}
                />
                <button type="submit" className={btn("primary", { size: "lg", className: "sm:min-w-[150px]" })} disabled={submitting}>
                  {submitting ? "กำลังย่อ…" : "ย่อเลย!"}
                </button>
              </div>

              {errors.url && (
                <div className="px-3 pt-3 pb-1">
                  <FieldError id={urlErrId}>{errors.url}</FieldError>
                </div>
              )}
              {serverError && (
                <div role="alert" className="mt-3 flex items-start gap-2.5 rounded-[14px] bg-danger-soft px-4 py-3.5 font-medium text-danger">
                  <AlertIcon size={16} className="mt-1 shrink-0" />
                  <span>{serverError}</span>
                </div>
              )}

              {showMore && (
                <div
                  id={`${ids}-more`}
                  className="mx-2 mt-3.5 mb-2 grid animate-pop-in gap-x-12 gap-y-6 border-t border-line pt-6 md:grid-cols-2"
                >
                  <div className="grid content-start gap-2">
                    <label className="font-medium" htmlFor={`${ids}-alias`}>
                      ชื่อลิงก์ <span className="font-normal text-ink-soft">(ไม่บังคับ)</span>
                    </label>
                    {/* only rendered after a click, so window is always available */}
                    <div
                      className={cx(
                        "flex items-center rounded-[14px] border-2 bg-bg px-4 font-mono focus-within:border-orange",
                        errors.alias ? "border-danger" : "border-transparent",
                      )}
                    >
                      <span className="max-w-[55%] truncate text-ink-soft" aria-hidden="true">
                        {window.location.host}/
                      </span>
                      <input
                        ref={aliasRef}
                        id={`${ids}-alias`}
                        className="h-12 min-w-0 flex-1 bg-transparent font-mono text-ink placeholder:text-ink-soft focus:outline-none"
                        type="text"
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        maxLength={ALIAS_MAX}
                        placeholder="my-cat"
                        value={alias}
                        onChange={(e) => {
                          setAlias(e.target.value);
                          if (errors.alias) setErrors((p) => ({ ...p, alias: undefined }));
                        }}
                        aria-invalid={errors.alias ? true : undefined}
                        aria-describedby={errors.alias ? `${aliasErrId} ${aliasHintId}` : aliasHintId}
                      />
                    </div>
                    {errors.alias && <FieldError id={aliasErrId}>{errors.alias}</FieldError>}
                    <p id={aliasHintId} className="text-sm text-ink-soft">
                      ใช้ได้เฉพาะ a–z, A–Z, 0–9, - และ _ ยาว 3–16 ตัวอักษร หากไม่ระบุ ระบบจะสร้างให้อัตโนมัติ
                    </p>
                  </div>

                  <fieldset className="m-0 grid min-w-0 content-start gap-2 border-0 p-0">
                    <legend className="mb-2 p-0 font-medium">หมดอายุเมื่อไหร่</legend>
                    <div className="flex flex-wrap gap-1.5">
                      {EXPIRY_OPTIONS.map((o) => (
                        <label key={o.value} className="relative">
                          <input
                            type="radio"
                            className="peer absolute inset-0 m-0 cursor-pointer opacity-0"
                            name={`${ids}-expiry`}
                            value={o.value}
                            checked={expiry === o.value}
                            onChange={() => {
                              setExpiry(o.value);
                              if (errors.expiry) setErrors((p) => ({ ...p, expiry: undefined }));
                            }}
                          />
                          <span className="inline-flex min-h-11 items-center rounded-full px-4 text-[0.95rem] font-medium text-ink-soft transition-colors peer-checked:bg-orange-tint peer-checked:text-ink peer-hover:text-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
                            {o.label}
                          </span>
                        </label>
                      ))}
                    </div>
                    {expiry === "custom" && (
                      <>
                        <label className="sr-only" htmlFor={`${ids}-custom`}>
                          วันและเวลาหมดอายุ
                        </label>
                        <input
                          ref={customRef}
                          id={`${ids}-custom`}
                          className={inputClass({ className: "mt-1" })}
                          type="datetime-local"
                          value={customExpiry}
                          onChange={(e) => {
                            setCustomExpiry(e.target.value);
                            if (errors.expiry) setErrors((p) => ({ ...p, expiry: undefined }));
                          }}
                          aria-invalid={errors.expiry ? true : undefined}
                          aria-describedby={errors.expiry ? expiryErrId : undefined}
                        />
                      </>
                    )}
                    {errors.expiry && <FieldError id={expiryErrId}>{errors.expiry}</FieldError>}
                  </fieldset>
                </div>
              )}
            </div>

            <button
              type="button"
              className="group mt-3 ml-3.5 inline-flex min-h-11 cursor-pointer items-center gap-2 px-1 text-[0.95rem] font-medium text-orange-text"
              aria-expanded={showMore}
              aria-controls={`${ids}-more`}
              onClick={() => setShowMore((v) => !v)}
            >
              {showMore ? "ซ่อนตัวเลือก" : "ตั้งชื่อเอง & วันหมดอายุ"}
              <ChevronDown size={12} className="transition-transform duration-200 group-aria-expanded:rotate-180" />
            </button>
          </form>
        )}
      </div>
    </>
  );
}

/** Decorative "what you get" stack behind the panel: a tilted QR card and a short link. */
function ResultPreview() {
  return (
    <div aria-hidden="true" className="pointer-events-none max-md:hidden">
      <div className="absolute right-7 bottom-[calc(100%-52px)] w-[232px] rotate-8 rounded-[22px] border border-card-line bg-white p-5">
        <Image src="/qr-preview.svg" alt="" width={192} height={192} className="block h-auto w-full" />
      </div>
      <div className="absolute right-[172px] bottom-[calc(100%+158px)] z-10 -rotate-4 rounded-full border border-card-line bg-raised px-5 font-mono leading-12 whitespace-nowrap text-orange-text">
        nekoqr.com/my-cat
      </div>
    </div>
  );
}
