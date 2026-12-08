import { assertUuid, HttpError, json } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query, queryOne } from "@/lib/server/db";

export const GET = withCtx<{ id: string }>(async (ctx, _req, { id }) => {
  assertUuid(id);
  const conversation = await queryOne(`SELECT id, title FROM assistant_conversations WHERE id = $1 AND workspace_id = $2`, [id, ctx.workspace.id]);
  if (!conversation) throw new HttpError(404, "Conversation not found");
  const messages = await query(`SELECT id, role, content, sources, created_at FROM assistant_messages WHERE conversation_id = $1 ORDER BY created_at`, [id]);
  return json({ conversation, messages });
});

export const DELETE = withCtx<{ id: string }>(async (ctx, _req, { id }) => {
  assertUuid(id);
  await query(`DELETE FROM assistant_conversations WHERE id = $1 AND workspace_id = $2`, [id, ctx.workspace.id]);
  return json({ ok: true });
});
