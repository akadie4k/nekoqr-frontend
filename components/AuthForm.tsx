"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { ApiError, errorMessage, getMe, login, register } from "@/lib/api";
import { saveSession } from "@/lib/auth";
import { CatFace } from "./Cat";
import { AlertIcon } from "./icons";
import { btn, cardClass, cx, inputClass } from "./ui";

type Mode = "login" | "register";

// Light client-side checks; the backend's @Valid rules are the real source of truth.
const USERNAME_MIN = 3;
const USERNAME_MAX = 50;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72; // BCrypt only uses the first 72 bytes

interface Errors {
  username?: string;
  password?: string;
  confirm?: string;
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="flex items-start gap-1.5 text-sm font-medium text-danger">
      <AlertIcon size={14} className="mt-1 shrink-0" />
      {children}
    </p>
  );
}

/** Logs in, stores the JWT, then fills in the username from GET /auth/me. */
async function loginAndStore(username: string, password: string) {
  const token = await login({ username, password });
  saveSession(token);
  try {
    const me = await getMe();
    saveSession(token, me.username);
  } catch {
    // /auth/me not available: keep the username decoded from the token
  }
}

export function AuthForm({ mode }: { mode: Mode }) {
  const ids = useId();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isRegister = mode === "register";

  function validate(): Errors {
    const next: Errors = {};
    const u = username.trim();
    if (!u) next.username = "กรุณาระบุชื่อผู้ใช้";
    else if (isRegister && (u.length < USERNAME_MIN || u.length > USERNAME_MAX))
      next.username = `ชื่อผู้ใช้ต้องยาว ${USERNAME_MIN}–${USERNAME_MAX} ตัวอักษร`;
    if (!password) next.password = "กรุณาระบุรหัสผ่าน";
    else if (isRegister && (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX))
      next.password = `รหัสผ่านต้องยาว ${PASSWORD_MIN}–${PASSWORD_MAX} ตัวอักษร`;
    if (isRegister && password && confirm !== password) next.confirm = "รหัสผ่านทั้งสองช่องไม่ตรงกัน";
    return next;
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setServerError(null);
    setNotice(null);
    const next = validate();
    setErrors(next);
    if (next.username || next.password || next.confirm) return;

    const u = username.trim();
    setBusy(true);
    try {
      if (isRegister) {
        await register({ username: u, password });
        try {
          await loginAndStore(u, password);
        } catch {
          // account exists but auto-login failed (e.g. login endpoint not deployed yet)
          setNotice("สมัครสมาชิกสำเร็จแล้ว กรุณาเข้าสู่ระบบ");
          setPassword("");
          setConfirm("");
          return;
        }
      } else {
        await loginAndStore(u, password);
      }
      router.push("/links");
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        setErrors({ username: err.fieldErrors.username, password: err.fieldErrors.password });
        if (!err.fieldErrors.username && !err.fieldErrors.password) setServerError(err.message);
      } else if (err instanceof ApiError && err.status === 409) {
        setErrors({ username: err.message });
      } else {
        setServerError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  const field = (
    name: keyof Errors,
    label: string,
    value: string,
    set: (v: string) => void,
    props: { type: string; autoComplete: string },
  ) => {
    const errId = `${ids}-${name}-err`;
    return (
      <div className="grid gap-2">
        <label className="font-medium" htmlFor={`${ids}-${name}`}>
          {label}
        </label>
        <input
          id={`${ids}-${name}`}
          className={inputClass()}
          type={props.type}
          autoComplete={props.autoComplete}
          autoCapitalize="off"
          spellCheck={false}
          value={value}
          onChange={(e) => {
            set(e.target.value);
            if (errors[name]) setErrors((p) => ({ ...p, [name]: undefined }));
          }}
          aria-invalid={errors[name] ? true : undefined}
          aria-describedby={errors[name] ? errId : undefined}
        />
        {errors[name] && <FieldError id={errId}>{errors[name]!}</FieldError>}
      </div>
    );
  };

  return (
    <div className="relative mx-auto mt-[150px] w-[min(100%-32px,440px)]">
      <div className="pointer-events-none absolute bottom-[calc(100%-18px)] left-1/2 z-20 w-[150px] -translate-x-1/2">
        <CatFace mood={serverError ? "sad" : busy ? "curious" : "idle"} paws />
      </div>
      <div className={cx(cardClass, "px-6 pt-10 pb-8 sm:px-10")}>
        <div className="grid justify-items-center gap-1 text-center">
          <h1 className="text-[1.75rem] leading-normal font-semibold">{isRegister ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}</h1>
          <p className="text-ink-soft">
            {isRegister ? "สร้างบัญชีเพื่อเก็บลิงก์และดูยอดคลิกย้อนหลัง" : "ยินดีต้อนรับกลับมา น้องส้มรออยู่"}
          </p>
        </div>

        <form className="mt-6 grid gap-[18px]" onSubmit={onSubmit} noValidate>
          {field("username", "ชื่อผู้ใช้", username, setUsername, { type: "text", autoComplete: "username" })}
          {field("password", "รหัสผ่าน", password, setPassword, {
            type: "password",
            autoComplete: isRegister ? "new-password" : "current-password",
          })}
          {isRegister &&
            field("confirm", "ยืนยันรหัสผ่าน", confirm, setConfirm, { type: "password", autoComplete: "new-password" })}

          {notice && (
            <div role="status" className="rounded-[14px] bg-success-soft px-4 py-3 font-medium text-success">
              {notice}{" "}
              <Link href="/login" className="font-semibold underline">
                ไปหน้าเข้าสู่ระบบ
              </Link>
            </div>
          )}
          {serverError && (
            <div role="alert" className="flex items-start gap-2.5 rounded-[14px] bg-danger-soft px-4 py-3.5 font-medium text-danger">
              <AlertIcon size={16} className="mt-1 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <button type="submit" className={btn("primary", { size: "lg" })} disabled={busy}>
            {busy ? "กำลังดำเนินการ…" : isRegister ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-ink-soft">
          {isRegister ? "มีบัญชีอยู่แล้ว? " : "ยังไม่มีบัญชี? "}
          <Link href={isRegister ? "/login" : "/register"} className="font-semibold text-orange-text">
            {isRegister ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
          </Link>
        </p>
      </div>
    </div>
  );
}
