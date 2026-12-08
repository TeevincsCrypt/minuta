import { z } from "zod";
import type Anthropic from "@anthropic-ai/sdk";
import { HttpError, json, readJson } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query, queryOne } from "@/lib/server/db";
import { answerQuestion } from "@/lib/server/ai/memory";

export const maxDuration = 60;

/** Ask MINUTA's meeting memory. Retrieval-augmented: only relevant stored records are sent to the model. */
export const POST = withCtx(async (ctx, req) => {
  const body = await readJson(req, z.object({ question: z.string().trim().min(2).max(1000), conversation_id: z.string().uuid().nullable().optional() }));
  const ws = ctx.workspace.id;
  let conversationId = body.conversation_id ?? null;
  let history: { role: "user" | "assistant"; content: string }[] = [];
  if (conversationId) {
    const ok = await queryOne(`SELECT 1 FROM assistant_conversations WHERE id = $1 AND workspace_id = $2`, [conversationId, ws]);
    if (!ok) throw new HttpError(404, "Conversation not found");
    history = await query<{ role: "user" | "assistant"; content: string }>(
      `SELECT role, content FROM assistant_messages WHERE conversation_id = $1 ORDER BY created_at DESC LIMIT 6`,
      [conversationId],
    );
  }
  const answer = await answerQuestion({
    workspaceId: ws,
    question: body.question,
    history: history.reverse().map((m) => ({ role: m.role, content: m.content.replace(/\[S\d+\]/g, "") }) as Anthropic.MessageParam),
  });
  if (!conversationId) {
    const [c] = await query<{ id: string }>(`INSERT INTO assistant_conversations (workspace_id, title) VALUES ($1, $2) RETURNING id`, [ws, body.question.slice(0, 80)]);
    conversationId = c.id;
  }
  const [userMsg] = await query(
    `INSERT INTO assistant_messages (conversation_id, role, content) VALUES ($1, 'user', $2) RETURNING id, role, content, sources, created_at`,
    [conversationId, body.question],
  );
  const [assistantMsg] = await query(
    `INSERT INTO assistant_messages (conversation_id, role, content, sources, model) VALUES ($1, 'assistant', $2, $3, $4)
     RETURNING id, role, content, sources, created_at`,
    [conversationId, answer.text, JSON.stringify(answer.sources), answer.model],
  );
  await query(`UPDATE assistant_conversations SET updated_at = now() WHERE id = $1`, [conversationId]);
  return json({ conversation_id: conversationId, messages: [userMsg, assistantMsg] });
});
