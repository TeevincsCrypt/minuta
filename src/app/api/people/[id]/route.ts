import { assertUuid, HttpError, json } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query } from "@/lib/server/db";

export const DELETE = withCtx<{ id: string }>(async (ctx, _req, { id }) => {
  assertUuid(id);
  const rows = await query(`DELETE FROM people WHERE id = $1 AND workspace_id = $2 RETURNING id`, [id, ctx.workspace.id]);
  if (!rows.length) throw new HttpError(404, "Person not found");
  return json({ ok: true });
});
