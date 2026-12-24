import type { LinkStatus } from "@/lib/format";
import { DownloadQrButton } from "./actions";
import { QrCode, QrUnavailable } from "./QrCode";
import { cx, QrTile } from "./ui";

interface QrCardProps {
  shortCode: string;
  status: LinkStatus;
  expiresAt: string | null;
  className?: string;
}

/** QR code + download controls on a raised card (used by the result view and the link detail page). */
export function QrCard({ shortCode, status, expiresAt, className }: QrCardProps) {
  return (
    <section
      aria-label="QR code"
      className={cx("w-full max-w-[330px] rounded-[26px] border border-card-line bg-raised p-6", className)}
    >
      {status === "active" ? (
        <div className="grid gap-5">
          <QrTile>
            <QrCode shortCode={shortCode} className="h-auto w-full rounded-md" />
          </QrTile>
          <DownloadQrButton shortCode={shortCode} filename={`nekoqr-${shortCode}`} />
        </div>
      ) : (
        <QrUnavailable status={status} expiresAt={expiresAt} />
      )}
    </section>
  );
}
