import { z } from "zod";
import { handler, HttpError, json, readJson } from "@/lib/server/http";
import { query, queryOne, transaction } from "@/lib/server/db";
import { checkRateLimit, recordAttempt, verifyPassword } from "@/lib/server/auth";
import { endSession, requireAccount } from "@/lib/server/session";

/**
 * Permanently deletes the signed-in account, every workspace it owns (with all meetings,
 * transcripts, commitments and AI output) and its sessions. Requires the account password.
 */
export const DELETE = handler(async (req: Request) => {
  const user = await requireAccount();
  const { password } = await readJson(req, z.object({ password: z.string().min(1).max(200) }));
  const key = `delete:user:${user.id}`;
  await checkRateLimit(key, 5, 15);
  const row = await queryOne<{ password_hash: string | null }>(`SELECT password_hash FROM users WHERE id = $1`, [user.id]);
  if (!(await verifyPassword(password, row?.password_hash ?? null))) {
    await recordAttempt(key);
    throw new HttpError(403, "That password is incorrect.");
  }
  await transaction(async (tx) => {
    await tx.query(
      `DELETE FROM workspaces WHERE id IN (SELECT workspace_id FROM workspace_members WHERE user_id = $1 AND role = 'owner')`,
      [user.id],
    );
    await tx.query(`DELETE FROM users WHERE id = $1`, [user.id]);
  });
  await endSession();
  void query(`DELETE FROM auth_attempts WHERE key = $1`, [key]).catch(() => {});
  return json({ ok: true });
});
