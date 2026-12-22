import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes, scrypt as _scrypt, timingSafeEqual, createHmac } from "crypto";
import { promisify } from "util";
import { db } from "./store";
import type { Dealer } from "./types";

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const COOKIE = "sw_session";
const DAY = 24 * 3600;

type Session = { role: "admin"; exp: number } | { role: "dealer"; id: string; exp: number; pv: string };

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters). See .env.example.");
  return s;
}
const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

function encode(s: Session) {
  const body = Buffer.from(JSON.stringify(s)).toString("base64url");
  return body + "." + sign(body);
}
function decode(v?: string): Session | null {
  if (!v) return null;
  const [body, mac] = v.split(".");
  if (!body || !mac) return null;
  const a = Buffer.from(sign(body)), b = Buffer.from(mac);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString()) as Session;
    return s.exp > Date.now() / 1000 ? s : null;
  } catch {
    return null;
  }
}

type NoExp<T> = T extends unknown ? Omit<T, "exp"> : never;
export async function setSession(s: NoExp<Session>, days: number) {
  const exp = Math.floor(Date.now() / 1000) + days * DAY;
  (await cookies()).set(COOKIE, encode({ ...s, exp } as Session), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: days * DAY,
  });
}
export async function clearSession() {
  (await cookies()).delete(COOKIE);
}
export async function getSession() {
  return decode((await cookies()).get(COOKIE)?.value);
}

/* PINs are stored hashed. `pv` (pin version) in the cookie logs a dealer out when the owner resets the PIN. */
export async function hashPin(pin: string) {
  const salt = randomBytes(16);
  return salt.toString("base64url") + ":" + (await scrypt(pin, salt, 32)).toString("base64url");
}
export async function checkPin(pin: string, hash?: string) {
  if (!hash) return false;
  const [salt, h] = hash.split(":");
  const got = await scrypt(pin, Buffer.from(salt, "base64url"), 32);
  const want = Buffer.from(h, "base64url");
  return got.length === want.length && timingSafeEqual(got, want);
}
export const pinVersion = (hash?: string) => (hash ? hash.slice(0, 8) : "");

/** Admin login. With Postgres the password hash lives in app_admins (created from ADMIN_PASSWORD on first login); otherwise ADMIN_PASSWORD is compared directly. */
export async function checkAdminPassword(pw: string) {
  const want = process.env.ADMIN_PASSWORD;
  let admin = await db().getAdmin("admin");
  if (!admin && want) {
    await db().createAdmin("admin", await hashPin(want));
    admin = await db().getAdmin("admin");
  }
  if (admin) {
    const okPw = await checkPin(pw, admin.passwordHash);
    if (okPw) await db().touchAdmin("admin");
    return okPw;
  }
  if (!want) throw new Error("ADMIN_PASSWORD is not set. See .env.example.");
  const a = createHmac("sha256", "cmp").update(pw).digest(), b = createHmac("sha256", "cmp").update(want).digest();
  return timingSafeEqual(a, b);
}

/* Helpers for pages (redirect) and API routes (return null). */
export async function adminOrNull() {
  const s = await getSession();
  return s?.role === "admin" ? s : null;
}
export async function requireAdminPage() {
  if (!(await adminOrNull())) redirect("/admin/login");
}
export async function dealerOrNull(): Promise<Dealer | null> {
  const s = await getSession();
  if (s?.role !== "dealer") return null;
  const d = (await db().getConfig()).dealers.find((x) => x.id === s.id);
  if (!d || !d.active || pinVersion(d.pinHash) !== s.pv) return null;
  return d;
}
export async function requireDealerPage(): Promise<Dealer> {
  const d = await dealerOrNull();
  if (!d) redirect("/login");
  return d;
}

/** Matches a typed mobile number against a dealer's listed numbers (last 10 digits). */
export function mobileMatches(listed: string, typed: string) {
  const t = typed.replace(/\D/g, "").slice(-10);
  if (t.length !== 10) return false;
  return listed.split(/[,/]/).some((m) => m.replace(/\D/g, "").slice(-10) === t);
}
