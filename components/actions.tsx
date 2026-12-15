"use client";

import { useId, useRef, useState } from "react";
import { errorMessage, fetchQr, QR_MAX_SIZE, QR_MIN_SIZE } from "@/lib/api";
import { CheckIcon, CopyIcon, DownloadIcon, FacebookIcon, LineIcon, ShareIcon, XBrandIcon } from "./icons";
import { btn, cx } from "./ui";

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for http:// or older browsers
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

interface CopyButtonProps {
  text: string;
  variant?: "primary" | "ghost" | "icon";
  label?: string;
}

export function CopyButton({ text, variant = "ghost", label = "คัดลอก" }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function onCopy() {
    const ok = await writeClipboard(text);
    if (!ok) return;
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  }

  const Icon = copied ? CheckIcon : CopyIcon;

  if (variant === "icon") {
    return (
      <button
        type="button"
        className={btn("ghost", { size: "icon", done: copied })}
        onClick={onCopy}
        aria-label={copied ? "คัดลอกแล้ว" : `${label} ${text}`}
        title={copied ? "คัดลอกแล้ว" : label}
      >
        <Icon size={18} />
      </button>
    );
  }

  return (
    <button
      type="button"
      className={btn(variant === "primary" ? "primary" : "ghost", { done: copied })}
      onClick={onCopy}
    >
      <Icon size={18} />
      <span aria-live="polite">{copied ? "คัดลอกแล้ว!" : label}</span>
    </button>
  );
}

/** Preset QR sizes in pixels; "custom" lets the user type any value the backend accepts. */
const QR_SIZE_PRESETS = [
  { value: "300", label: "300 px (แชร์ในแชต)" },
  { value: "500", label: "500 px (เว็บ / สไลด์)" },
  { value: "1000", label: "1000 px (พิมพ์)" },
  { value: "custom", label: "กำหนดเอง" },
];

/** Picks a size, then downloads the backend-generated PNG (GET /api/v1/links/{code}/qr?size=). */
export function DownloadQrButton({ shortCode, filename }: { shortCode: string; filename: string }) {
  const ids = useId();
  const [preset, setPreset] = useState("1000");
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Same limits as the backend (MIN_QR_SIZE / MAX_QR_SIZE); null = invalid. */
  function chosenSize(): number | null {
    const raw = preset === "custom" ? custom.trim() : preset;
    if (!/^\d+$/.test(raw)) return null;
    const n = Number(raw);
    return n >= QR_MIN_SIZE && n <= QR_MAX_SIZE ? n : null;
  }

  async function onDownload() {
    const size = chosenSize();
    if (size === null) {
      setError(`กรุณาระบุขนาดเป็นตัวเลข ${QR_MIN_SIZE}–${QR_MAX_SIZE} px`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const blob = await fetchQr(shortCode, size);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${filename}-${size}px.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const errId = `${ids}-err`;
  const fieldClass =
    "min-h-11 rounded-2xl border-2 border-line bg-surface-2 px-3 text-[0.95rem] text-ink focus:border-orange focus:outline-none aria-invalid:border-danger";

  return (
    <div className="grid w-full max-w-[280px] justify-items-center gap-2">
      <div className="flex w-full flex-wrap items-center justify-center gap-2">
        <label className="sr-only" htmlFor={`${ids}-size`}>
          ขนาด QR code
        </label>
        <select
          id={`${ids}-size`}
          className={cx(fieldClass, "min-w-0 flex-1 cursor-pointer")}
          value={preset}
          onChange={(e) => {
            setPreset(e.target.value);
            setError(null);
          }}
        >
          {QR_SIZE_PRESETS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {preset === "custom" && (
          <>
            <label className="sr-only" htmlFor={`${ids}-custom`}>
              ขนาดที่กำหนดเอง (พิกเซล)
            </label>
            <input
              id={`${ids}-custom`}
              className={cx(fieldClass, "w-[110px] font-mono")}
              type="number"
              inputMode="numeric"
              min={QR_MIN_SIZE}
              max={QR_MAX_SIZE}
              step={10}
              placeholder={`${QR_MIN_SIZE}–${QR_MAX_SIZE}`}
              value={custom}
              onChange={(e) => {
                setCustom(e.target.value);
                setError(null);
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errId : undefined}
            />
          </>
        )}
      </div>
      <button type="button" className={btn("ghost", { className: "w-full" })} onClick={onDownload} disabled={busy}>
        <DownloadIcon size={18} />
        <span>{busy ? "กำลังเตรียม…" : "โหลด QR (PNG)"}</span>
      </button>
      {error && (
        <p id={errId} role="alert" className="text-center text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** LINE / Facebook / X share links + the native share sheet on phones. */
export function ShareButtons({ url, text = "ลิงก์จาก NekoQR" }: { url: string; text?: string }) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  const targets = [
    {
      name: "LINE",
      href: `https://social-plugins.line.me/lineit/share?url=${u}`,
      Icon: LineIcon,
      cls: "hover:border-[#06C755] hover:text-[#06C755]",
    },
    {
      name: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
      Icon: FacebookIcon,
      cls: "hover:border-[#1877F2] hover:text-[#1877F2]",
    },
    {
      name: "X",
      href: `https://x.com/intent/post?url=${u}&text=${t}`,
      Icon: XBrandIcon,
      cls: "hover:border-ink",
    },
  ];

  async function nativeShare() {
    try {
      await navigator.share({ url, title: "NekoQR", text });
    } catch {
      // user cancelled
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm text-muted">แชร์ไปที่</span>
      {targets.map(({ name, href, Icon, cls }) => (
        <a
          key={name}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={btn("ghost", { size: "icon", className: cls })}
          aria-label={`แชร์ไป ${name}`}
          title={name}
        >
          <Icon size={18} />
        </a>
      ))}
      <button
        type="button"
        className={btn("ghost", { size: "icon", className: "sm:hidden" })}
        onClick={nativeShare}
        aria-label="แชร์ด้วยแอปอื่น"
        title="แชร์"
      >
        <ShareIcon size={18} />
      </button>
    </div>
  );
}
