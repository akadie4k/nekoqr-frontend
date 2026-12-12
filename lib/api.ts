/**
 * NekoQR API client — matches the Spring backend (Swagger UI: /swagger-ui.html).
 *
 *   POST   /api/v1/auth/register        create account          (no token)
 *   POST   /api/v1/auth/login           get a JWT               (no token)
 *   GET    /api/v1/auth/me              current user            (token)
 *   POST   /api/v1/links                create short link       (token optional → owner)
 *   GET    /api/v1/links?page&size      my links, paged         (token)
 *   GET    /api/v1/links/{code}         one of my links         (token)
 *   DELETE /api/v1/links/{code}         soft delete (deactivate)(token)
 *   GET    /api/v1/links/{code}/qr?size PNG QR code, 410 if inactive/expired
 *   GET    /{code}                      302 redirect (proxied by next.config.ts)
 *
 * Requests go to the same origin; next.config.ts rewrites /api/v1/* to the
 * backend, so the browser never needs CORS.
 *
 * Backend error shape:
 *   { status, error, message, path, timestamp, fieldErrors?: { field: msg } }
 * Dates are LocalDateTime (no timezone), e.g. "2026-11-06T23:24:43.053475".
 */
import { clearSession, getToken } from "./auth";

/* ---------- types (same field names as the backend JSON) ---------- */

export interface LinkResponse {
  shortCode: string;
  originalUrl: string;
  shortUrl: string;
  clickCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

/** Backend class: LinkPageResponse */
export interface LinkPageResponse {
  content: LinkResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface CreateLinkRequest {
  /** must match ^https?://.+ , max 2048 chars */
  originalUrl: string;
  /** must match ^[A-Za-z0-9_-]{3,16}$ */
  customAlias?: string;
  /** local date-time without zone, e.g. 2026-11-08T21:30:00 */
  expiresAt?: string;
}

export interface AuthRequest {
  username: string;
  password: string;
}

export interface UserResponse {
  id: string;
  username: string;
  createdAt: string;
}

/** Login response. Field name may be accessToken or token depending on the DTO. */
export interface LoginResponse {
  accessToken?: string;
  token?: string;
  tokenType?: string;
  expiresIn?: number;
}

export type FieldErrors = Partial<Record<string, string>>;

export class ApiError extends Error {
  status: number;
  fieldErrors: FieldErrors;
  /** original backend text (English), for debugging */
  serverMessage?: string;
  constructor(status: number, message: string, fieldErrors: FieldErrors = {}, serverMessage?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.serverMessage = serverMessage;
  }
}

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "").replace(/\/$/, "");

const STATUS_MESSAGES: Record<number, string> = {
  400: "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบแล้วลองอีกครั้ง",
  401: "กรุณาเข้าสู่ระบบก่อนใช้งานส่วนนี้",
  404: "ไม่พบลิงก์ที่ต้องการ",
  409: "ชื่อลิงก์นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น",
  410: "ลิงก์นี้ถูกปิดใช้งานหรือหมดอายุแล้ว",
  429: "มีการส่งคำขอบ่อยเกินไป กรุณารอสักครู่แล้วลองอีกครั้ง",
  503: "ระบบสร้างลิงก์ไม่สำเร็จชั่วคราว กรุณาลองอีกครั้ง",
};

/**
 * Backend validation messages are English; show Thai per field instead.
 * (The raw server text is kept on ApiError.serverMessage for debugging.)
 */
const FIELD_MESSAGES: Record<string, string> = {
  originalUrl: "รูปแบบลิงก์ไม่ถูกต้อง กรุณาระบุลิงก์ที่ขึ้นต้นด้วย http:// หรือ https://",
  customAlias: "ชื่อลิงก์ต้องมี 3–16 ตัวอักษร และใช้ได้เฉพาะ a–z, A–Z, 0–9, - และ _",
  expiresAt: "วันหมดอายุไม่ถูกต้อง กรุณาเลือกวันและเวลาในอนาคต",
};

interface RequestOptions extends RequestInit {
  /** per-call override for some status codes (e.g. 409 on register = username taken) */
  messages?: Partial<Record<number, string>>;
  /** false = never send the token (login/register) */
  auth?: boolean;
}

async function readError(res: Response, overrides: Partial<Record<number, string>> = {}): Promise<ApiError> {
  let serverMessage: string | undefined;
  const fieldErrors: FieldErrors = {};
  try {
    const body = JSON.parse(await res.text()) as Record<string, unknown>;
    if (body.fieldErrors && typeof body.fieldErrors === "object") {
      for (const [field, msg] of Object.entries(body.fieldErrors as Record<string, string>)) {
        fieldErrors[field] = FIELD_MESSAGES[field] ?? msg;
      }
    }
    if (typeof body.message === "string") serverMessage = body.message;
  } catch {
    // not JSON (e.g. proxy error page) — fall through to status messages
  }

  const firstField = Object.values(fieldErrors).find(Boolean);
  const message =
    firstField ??
    overrides[res.status] ??
    STATUS_MESSAGES[res.status] ??
    (res.status >= 500
      ? "ระบบขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้งในภายหลัง"
      : `เกิดข้อผิดพลาด (รหัส ${res.status}) กรุณาลองใหม่อีกครั้ง`);
  return new ApiError(res.status, message, fieldErrors, serverMessage);
}

/** fetch + Bearer token + one error format. Returns the raw Response when ok. */
async function send(path: string, { messages, auth = true, ...init }: RequestOptions = {}): Promise<Response> {
  const token = auth ? getToken() : null;
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(0, "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบว่า backend ทำงานอยู่แล้วลองอีกครั้ง");
  }
  if (res.ok) return res;

  // Token expired or invalid → drop it so the UI shows "please log in"
  if (res.status === 401 && token) {
    clearSession();
    throw new ApiError(401, "เซสชันหมดอายุแล้ว กรุณาเข้าสู่ระบบใหม่");
  }
  throw await readError(res, messages);
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await send(path, {
    ...options,
    headers: { Accept: "application/json", ...options.headers },
  });
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/* ---------- auth ---------- */

export function register(body: AuthRequest): Promise<UserResponse> {
  return request<UserResponse>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(body),
    auth: false,
    messages: { 409: "ชื่อผู้ใช้นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น" },
  });
}

/** Returns the JWT string. */
export async function login(body: AuthRequest): Promise<string> {
  const res = await request<LoginResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(body),
    auth: false,
    messages: { 401: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" },
  });
  const token = res?.accessToken ?? res?.token;
  if (!token) throw new ApiError(500, "ระบบตอบกลับไม่มี token กรุณาตรวจสอบ backend");
  return token;
}

export function getMe(): Promise<UserResponse> {
  return request<UserResponse>("/api/v1/auth/me");
}

/* ---------- links ---------- */

export function createLink(body: CreateLinkRequest): Promise<LinkResponse> {
  return request<LinkResponse>("/api/v1/links", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function listLinks(page = 0, size = 20): Promise<LinkPageResponse> {
  const qs = new URLSearchParams({ page: String(page), size: String(size) });
  return request<LinkPageResponse>(`/api/v1/links?${qs}`);
}

export function getLink(shortCode: string): Promise<LinkResponse> {
  return request<LinkResponse>(`/api/v1/links/${encodeURIComponent(shortCode)}`);
}

/** Soft delete: the backend marks the link inactive (DELETE /api/v1/links/{code}). */
export async function deactivateLink(shortCode: string): Promise<void> {
  await send(`/api/v1/links/${encodeURIComponent(shortCode)}`, { method: "DELETE" });
}

/* ---------- QR code (generated by the backend with ZXing) ---------- */

/** Same limits as the backend controller (MIN_QR_SIZE / MAX_QR_SIZE). */
export const QR_MIN_SIZE = 100;
export const QR_MAX_SIZE = 1000;

export function qrUrl(shortCode: string, size = 300): string {
  const s = Math.min(QR_MAX_SIZE, Math.max(QR_MIN_SIZE, Math.round(size)));
  return `${API_BASE}/api/v1/links/${encodeURIComponent(shortCode)}/qr?size=${s}`;
}

/** Downloads the PNG as a Blob (fetch instead of <img> so we can read 404 / 410). */
export async function fetchQr(shortCode: string, size = 300, signal?: AbortSignal): Promise<Blob> {
  const res = await send(qrUrl(shortCode, size).slice(API_BASE.length), {
    signal,
    auth: false,
    headers: { Accept: "image/png" },
    messages: { 410: "ลิงก์นี้ถูกปิดใช้งานหรือหมดอายุแล้ว จึงไม่มี QR code" },
  });
  return res.blob();
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง";
}
