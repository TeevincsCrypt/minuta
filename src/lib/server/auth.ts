import "server-only";
import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { query, queryOne } from "./db";
import { HttpError } from "./http";

// Password hashing: scrypt (N=2^15, r=8, p=1) with a 16-byte random salt per password.
const N = 32768;
const R = 8;
const P = 1;
const KEYLEN = 64;

function scrypt(password: string, salt: Buffer, opts: ScryptOptions) {
  return new Promise<Buffer>((resolve, reject) =>
    scryptCb(password.normalize("NFKC"), salt, KEYLEN, { ...opts, maxmem: 256 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, { N, r: R, p: P });
  return ["scrypt", N, R, P, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const parts = stored?.split("$");
  if (!parts || parts.length !== 6 || parts[0] !== "scrypt") {
    // Spend comparable time when there is no account, so response timing doesn't reveal which emails exist.
    await scrypt(password, randomBytes(16), { N, r: R, p: P });
    return false;
  }
  const [, n, r, p, salt, expected] = parts;
  const key = await scrypt(password, Buffer.from(salt, "base64url"), { N: Number(n), r: Number(r), p: Number(p) });
  const want = Buffer.from(expected, "base64url");
  return want.length === key.length && timingSafeEqual(want, key);
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Best-effort client IP from Netlify's edge headers. */
export function clientIp(req: Request): string {
  return req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/**
 * Sliding-window rate limit stored in the database, so it holds across serverless instances.
 * Throws 429 when `key` already has `max` recorded attempts within the window.
 */
export async function checkRateLimit(key: string, max: number, windowMinutes: number) {
  const row = await queryOne<{ n: number }>(
    `SELECT count(*)::int AS n FROM auth_attempts WHERE key = $1 AND created_at > now() - make_interval(mins => $2)`,
    [key, windowMinutes],
  );
  if ((row?.n ?? 0) >= max) {
    throw new HttpError(429, `Too many attempts. Please wait ${windowMinutes} minutes and try again.`);
  }
}

export async function recordAttempt(...keys: string[]) {
  for (const key of keys) await query(`INSERT INTO auth_attempts (key) VALUES ($1)`, [key]);
  // Housekeeping: attempts older than a day are no longer needed.
  void query(`DELETE FROM auth_attempts WHERE created_at < now() - interval '1 day'`).catch(() => {});
}

export async function clearAttempts(key: string) {
  await query(`DELETE FROM auth_attempts WHERE key = $1`, [key]);
}
