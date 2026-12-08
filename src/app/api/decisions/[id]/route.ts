import { z } from "zod";
import { assertUuid, HttpError, json, readJson } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query } from "@/lib/server/db";
import { listCommitments } from "@/lib/server/queries";
import { logActivity } from "@/lib/server/activity";

export const GET = withCtx<{ id: string }>(async (ctx, _req, { id }) => {
  assertUuid(id);
  const rows = await query<{ id: string }>(`SELECT id FROM decisions WHERE id = $1 AND workspace_id = $2`, [id, ctx.workspace.id]);
  if (!rows.length) throw new HttpError(404, "Decision not found");
  const commitments = (await listCommitments(ctx.workspace.id)).filter((c) => c.decision?.id === id);
  return json({ commitments });
});

export const PATCH = withCtx<{ id: string }>(async (ctx, req, { id }) => {
  assertUuid(id);
  const body = await readJson(req, z.object({ status: z.enum(["active", "revisited", "superseded", "reversed"]) }));
  const rows = await query<{ title: string }>(
    `UPDATE decisions SET status = $3, updated_at = now() WHERE id = $1 AND workspace_id = $2 RETURNING title`,
    [id, ctx.workspace.id, body.status],
  );
  if (!rows.length) throw new HttpError(404, "Decision not found");
  await logActivity({ workspaceId: ctx.workspace.id, action: "decision.status", entityType: "decision", entityId: id, summary: `Decision “${rows[0].title}” marked ${body.status}` });
  return json({ ok: true });
});
