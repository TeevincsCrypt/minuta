import "server-only";
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { query, queryOne } from "./db";
import { HttpError } from "./http";

export const SESSION_COOKIE = "minuta_session";
export const WORKSPACE_COOKIE = "minuta_workspace";
const MAX_AGE = 60 * 60 * 24 * 60; // 60 days

export type SessionUser = { id: string; display_name: string; is_guest: boolean; email: string | null };
export type Workspace = { id: string; name: string; is_demo: boolean; role: string; created_at: string };
export type Ctx = { user: SessionUser; workspace: Workspace };

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: MAX_AGE,
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token || token.length < 32) return null;
  return queryOne<SessionUser>(
    `UPDATE sessions s SET last_used_at = now()
       FROM users u
      WHERE s.token_hash = $1 AND u.id = s.user_id
      RETURNING u.id, u.display_name, u.is_guest, u.email`,
    [hash(token)],
  );
}

/** Returns the current user, creating a guest account + session cookie when there is none (demo visitors). */
export async function getOrCreateSessionUser(displayName = "Guest"): Promise<SessionUser> {
  const existing = await getSessionUser();
  if (existing) return existing;
  const user = await queryOne<SessionUser>(
    `INSERT INTO users (display_name) VALUES ($1) RETURNING id, display_name, is_guest, email`,
    [displayName.slice(0, 60) || "Guest"],
  );
  if (!user) throw new HttpError(500, "Could not create user");
  await startSession(user.id);
  return user;
}

/** Issues a fresh session for the user and sets the cookie. Only a hash of the token is stored. */
export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await query(`INSERT INTO sessions (token_hash, user_id) VALUES ($1, $2)`, [hash(token), userId]);
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions);
}

/** Ends the current browser session: removes it server-side and clears the cookies. */
export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await query(`DELETE FROM sessions WHERE token_hash = $1`, [hash(token)]);
  store.delete(SESSION_COOKIE);
  store.delete(WORKSPACE_COOKIE);
}

/** A registered (non-guest) user is required, e.g. to create a workspace of your own. */
export async function requireAccount(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || user.is_guest) throw new HttpError(401, "Create an account or log in to continue.");
  return user;
}

export async function listWorkspaces(userId: string): Promise<Workspace[]> {
  return query<Workspace>(
    `SELECT w.id, w.name, w.is_demo, m.role, w.created_at
       FROM workspaces w JOIN workspace_members m ON m.workspace_id = w.id
      WHERE m.user_id = $1
      ORDER BY w.last_active_at DESC`,
    [userId],
  );
}

export async function setActiveWorkspace(workspaceId: string) {
  (await cookies()).set(WORKSPACE_COOKIE, workspaceId, cookieOptions);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);

/**
 * Resolve the signed-in user and the active workspace. Every workspace-scoped query in the app
 * goes through this: membership is verified on each request, so a user can never read or write
 * another workspace's data even by forging the workspace cookie.
 */
export async function getCtx(): Promise<Ctx | null> {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await cookies();
  const wanted = store.get(WORKSPACE_COOKIE)?.value;
  let workspace: Workspace | null = null;
  if (isUuid(wanted)) {
    workspace = await queryOne<Workspace>(
      `SELECT w.id, w.name, w.is_demo, m.role, w.created_at
         FROM workspaces w JOIN workspace_members m ON m.workspace_id = w.id
        WHERE w.id = $1 AND m.user_id = $2`,
      [wanted, user.id],
    );
  }
  if (!workspace) {
    workspace = (await listWorkspaces(user.id))[0] ?? null;
  }
  if (!workspace) return null;
  void query(`UPDATE workspaces SET last_active_at = now() WHERE id = $1 AND last_active_at < now() - interval '5 minutes'`, [workspace.id]).catch(() => {});
  return { user, workspace };
}

export async function requireCtx(): Promise<Ctx> {
  const ctx = await getCtx();
  if (!ctx) throw new HttpError(401, "No active workspace. Open the demo or create a workspace to continue.");
  return ctx;
}
