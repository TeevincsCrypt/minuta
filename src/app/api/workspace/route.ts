import { z } from "zod";
import { json, readJson, HttpError } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query } from "@/lib/server/db";
import { logActivity } from "@/lib/server/activity";

export const PATCH = withCtx(async (ctx, req) => {
  const body = await readJson(req, z.object({ name: z.string().trim().min(1).max(80).optional(), display_name: z.string().trim().min(1).max(60).optional() }));
  if (body.name) {
    await query(`UPDATE workspaces SET name = $2, updated_at = now() WHERE id = $1`, [ctx.workspace.id, body.name]);
    await logActivity({ workspaceId: ctx.workspace.id, action: "workspace.renamed", entityType: "workspace", entityId: ctx.workspace.id, summary: `Workspace renamed to "${body.name}"` });
  }
  if (body.display_name) await query(`UPDATE users SET display_name = $2 WHERE id = $1`, [ctx.user.id, body.display_name]);
  return json({ ok: true });
});

/** Permanently deletes the workspace and every record in it (meetings, transcripts, commitments, AI output...). */
export const DELETE = withCtx(async (ctx, req) => {
  const { confirm } = await readJson(req, z.object({ confirm: z.string() }));
  if (confirm !== ctx.workspace.name) throw new HttpError(400, "Type the workspace name to confirm deletion");
  if (ctx.workspace.role !== "owner") throw new HttpError(403, "Only the owner can delete a workspace");
  await query(`DELETE FROM workspaces WHERE id = $1`, [ctx.workspace.id]);
  return json({ ok: true });
});
