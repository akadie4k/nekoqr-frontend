"use client";

/**
 * Tiny auth store: keeps the JWT from POST /api/v1/auth/login in localStorage.
 *
 * Trade-off (simple on purpose): localStorage is readable by any script on the
 * page, so an XSS bug could steal the token. A production app would rather use
 * an HttpOnly cookie set by the backend.
 */
import { useSyncExternalStore } from "react";

const KEY = "nekoqr.session";

export interface Session {
  token: string;
  username: string;
  /** epoch millis from the JWT "exp" claim (null if missing) */
  expiresAt: number | null;
}

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedSession: Session | null = null;

function readRaw(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

/** Decodes the (unverified) payload of a JWT. Only for display — the backend verifies it. */
export function decodeJwt(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(json, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedSession = raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      cachedSession = null;
    }
  }
  if (cachedSession?.expiresAt && cachedSession.expiresAt <= Date.now()) {
    clearSession();
    return null;
  }
  return cachedSession;
}

export function getToken(): string | null {
  return getSession()?.token ?? null;
}

export function saveSession(token: string, username?: string) {
  const claims = decodeJwt(token);
  const exp = typeof claims?.exp === "number" ? claims.exp * 1000 : null;
  const session: Session = {
    token,
    username: username ?? (typeof claims?.username === "string" ? claims.username : "me"),
    expiresAt: exp,
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // storage blocked (private mode) — the user just stays logged out
  }
  emit();
}

export function clearSession() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // keep several tabs in sync
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Current session (null when logged out, and always null during SSR). */
export function useSession(): Session | null {
  return useSyncExternalStore(subscribe, getSession, () => null);
}
