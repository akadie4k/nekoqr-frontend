import type { LinkStatus } from "@/lib/format";
import { cx } from "./ui";

const STYLES: Record<LinkStatus, { label: string; cls: string }> = {
  active: { label: "ใช้งานได้", cls: "text-success" },
  expired: { label: "หมดอายุ", cls: "text-ink-soft" },
  disabled: { label: "ปิดใช้งาน", cls: "text-danger" },
};

export function StatusText({ status, className }: { status: LinkStatus; className?: string }) {
  const { label, cls } = STYLES[status];
  return <span className={cx("font-medium whitespace-nowrap", cls, className)}>{label}</span>;
}
