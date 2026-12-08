import { json, readJson } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query } from "@/lib/server/db";
import { BriefingRequestSchema, generateMeetingBriefing } from "@/lib/server/ai/briefing";

export const maxDuration = 60;

export const GET = withCtx(async (ctx) =>
  json({
    briefings: await query(
      `SELECT id, title, created_at, body->>'headline' AS headline FROM ai_insights
        WHERE workspace_id = $1 AND kind = 'meeting_briefing' ORDER BY created_at DESC LIMIT 20`,
      [ctx.workspace.id],
    ),
  }),
);

/** Prepare a pre-meeting briefing from historical commitments, decisions and open questions. */
export const POST = withCtx(async (ctx, req) => {
  const body = await readJson(req, BriefingRequestSchema);
  return json({ briefing: await generateMeetingBriefing(ctx.workspace.id, body) }, 201);
});
