import { z } from "zod";
import { handler, HttpError, json } from "@/lib/server/http";
import { query, queryOne } from "@/lib/server/db";
import { checkRateLimit, clientIp, hashPassword, normalizeEmail, recordAttempt } from "@/lib/server/auth";
import { endSession, getSessionUser, setActiveWorkspace, startSession, type SessionUser } from "@/lib/server/session";
import { createWorkspace } from "@/lib/server/workspaces";

const Schema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(60, "Name is too long"),
  email: z.email("Enter a valid email address").max(254),
  password: z.string().min(8, "Use at least 8 characters for your password").max(200, "Password is too long"),
  workspace: z.string().trim().max(80, "Workspace name is too long").optional(),
});

/**
 * Creates an account (email + password) and a first workspace, then signs the browser in.
 * A guest who was exploring the demo is upgraded in place, so the demo copy stays with the account.
 */
export const POST = handler(async (req: Request) => {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, "Request body must be JSON");
  }
  const parsed = Schema.safeParse(raw);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid sign-up details");
  const body = parsed.data;

  const ipKey = `signup:ip:${clientIp(req)}`;
  await checkRateLimit(ipKey, 10, 60);
  await recordAttempt(ipKey);

  const email = normalizeEmail(body.email);
  const taken = await queryOne(`SELECT 1 FROM users WHERE lower(email) = $1`, [email]);
  if (taken) throw new HttpError(409, "An account with this email already exists. Log in instead.");

  const passwordHash = await hashPassword(body.password);
  const current = await getSessionUser();
  let user: SessionUser | null;
  try {
    if (current?.is_guest) {
      user = await queryOne<SessionUser>(
        `UPDATE users SET email = $2, password_hash = $3, display_name = $4, is_guest = false, last_seen_at = now()
          WHERE id = $1 RETURNING id, display_name, is_guest, email`,
        [current.id, email, passwordHash, body.name],
      );
    } else {
      user = await queryOne<SessionUser>(
        `INSERT INTO users (display_name, email, password_hash, is_guest) VALUES ($1, $2, $3, false)
         RETURNING id, display_name, is_guest, email`,
        [body.name, email, passwordHash],
      );
    }
  } catch (error) {
    if ((error as { code?: string }).code === "23505") throw new HttpError(409, "An account with this email already exists. Log in instead.");
    throw error;
  }
  if (!user) throw new HttpError(500, "Could not create your account");

  // Rotate the session token whenever the account behind a browser changes.
  await endSession();
  await startSession(user.id);
  const ws = await createWorkspace(user, { name: body.workspace || `${body.name.split(" ")[0]}’s workspace`, demo: false });
  await setActiveWorkspace(ws.id);
  void query(`UPDATE users SET last_seen_at = now() WHERE id = $1`, [user.id]).catch(() => {});
  return json({ ok: true, redirect: "/app/meetings/new?first=1" }, 201);
});
