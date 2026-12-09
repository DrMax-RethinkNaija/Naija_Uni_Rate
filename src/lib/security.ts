import "server-only";
import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { query } from "./db";

/**
 * Privacy: raw IP addresses are never stored. We keep a hash of
 * (secret + today's date + IP), so the same visitor maps to the same key for
 * one day only and the key can't be reversed or linked across days. Rows are
 * deleted after 2 days. This is what the privacy notice describes.
 */
function secret(): string {
  const s = process.env.APP_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("APP_SECRET must be set in production");
  return s || "dev-only-secret";
}

export async function clientKey(): Promise<string> {
  const h = await headers();
  const ip =
    h.get("x-real-ip") ||
    h.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown";
  const day = new Date().toISOString().slice(0, 10);
  return crypto.createHmac("sha256", secret()).update(`${day}|${ip}`).digest("hex").slice(0, 32);
}

export const LIMITS = {
  review: 5,       // reviews per visitor per 24 h
  suggestion: 5,   // lecturer suggestions per 24 h
  report: 20,      // reports per 24 h
  vote: 200,       // votes per 24 h
  admin_login: 10, // failed admin logins per 24 h
} as const;

/** Returns true if allowed (and records the event), false if over the limit. */
export async function rateLimit(bucket: keyof typeof LIMITS, key: string): Promise<boolean> {
  await query("DELETE FROM rate_events WHERE created_at < now() - interval '2 days'");
  const [{ n }] = await query<{ n: number }>(
    "SELECT count(*)::int AS n FROM rate_events WHERE bucket=$1 AND key_hash=$2 AND created_at > now() - interval '1 day'",
    [bucket, key]
  );
  if (n >= LIMITS[bucket]) return false;
  await query("INSERT INTO rate_events (bucket, key_hash) VALUES ($1,$2)", [bucket, key]);
  return true;
}

/**
 * Cloudflare Turnstile (bot check). Enforced when TURNSTILE_SECRET_KEY is
 * set; skipped in local dev without keys.
 */
export async function verifyTurnstile(token: string | undefined): Promise<boolean> {
  const key = process.env.TURNSTILE_SECRET_KEY;
  if (!key) return process.env.NODE_ENV !== "production";
  if (!token) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: key, response: token }),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

// ── Admin session (single moderator) ─────────────────────────────────────────
const COOKIE = "rmnl_admin";
const SESSION_HOURS = 12;

function sign(value: string): string {
  return crypto.createHmac("sha256", secret()).update(value).digest("hex");
}

export function checkAdminPassword(password: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected.length < 12) return false; // refuse weak or missing config
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function startAdminSession() {
  const expires = Date.now() + SESSION_HOURS * 3600_000;
  const value = `${expires}.${sign(String(expires))}`;
  (await cookies()).set(COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function endAdminSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return false;
  const [exp, sig] = v.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = sign(exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
