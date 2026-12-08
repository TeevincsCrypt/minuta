import { assertUuid, HttpError, json } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query, queryOne } from "@/lib/server/db";

export const GET = withCtx<{ id: string }>(async (ctx, _req, { id }) => {
  assertUuid(id);
  const row = await queryOne<{ id: string; body: Record<string, unknown> }>(
    `SELECT id, body FROM ai_insights WHERE id = $1 AND workspace_id = $2 AND kind = 'meeting_briefing'`,
    [id, ctx.workspace.id],
  );
  if (!row) throw new HttpError(404, "Briefing not found");
  return json({ briefing: { ...row.body, id: row.id } });
});

export const DELETE = withCtx<{ id: string }>(async (ctx, _req, { id }) => {
  assertUuid(id);
  await query(`DELETE FROM ai_insights WHERE id = $1 AND workspace_id = $2 AND kind = 'meeting_briefing'`, [id, ctx.workspace.id]);
  return json({ ok: true });
});
