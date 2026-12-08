import { json } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query } from "@/lib/server/db";

export const GET = withCtx(async (ctx) =>
  json({
    conversations: await query(
      `SELECT c.id, c.title, c.updated_at, (SELECT count(*) FROM assistant_messages m WHERE m.conversation_id = c.id)::int AS message_count
         FROM assistant_conversations c WHERE c.workspace_id = $1 ORDER BY c.updated_at DESC LIMIT 30`,
      [ctx.workspace.id],
    ),
  }),
);
