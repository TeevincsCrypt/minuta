import { z } from "zod";
import { handler, HttpError, json, readJson } from "@/lib/server/http";
import { query, queryOne } from "@/lib/server/db";
import { checkRateLimit, clearAttempts, clientIp, normalizeEmail, recordAttempt, verifyPassword } from "@/lib/server/auth";
import { endSession, listWorkspaces, setActiveWorkspace, startSession } from "@/lib/server/session";

const Schema = z.object({
  email: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(200),
});

export const POST = handler(async (req: Request) => {
  const body = await readJson(req, Schema);
  const email = normalizeEmail(body.email);
  const emailKey = `login:email:${email}`;
  const ipKey = `login:ip:${clientIp(req)}`;
  await checkRateLimit(emailKey, 5, 15);
  await checkRateLimit(ipKey, 30, 15);

  const user = await queryOne<{ id: string; password_hash: string | null }>(
    `SELECT id, password_hash FROM users WHERE lower(email) = $1 AND NOT is_guest`,
    [email],
  );
  const ok = await verifyPassword(body.password, user?.password_hash ?? null);
  if (!user || !ok) {
    await recordAttempt(emailKey, ipKey);
    throw new HttpError(401, "Incorrect email or password.");
  }
  await clearAttempts(emailKey);

  // Replace whatever session this browser had (e.g. a guest demo session) with the account's.
  await endSession();
  await startSession(user.id);
  void query(`UPDATE users SET last_seen_at = now() WHERE id = $1`, [user.id]).catch(() => {});

  const workspaces = await listWorkspaces(user.id);
  const preferred = workspaces.find((w) => !w.is_demo) ?? workspaces[0];
  if (preferred) await setActiveWorkspace(preferred.id);
  return json({ ok: true, redirect: preferred ? "/app" : "/start" });
});
