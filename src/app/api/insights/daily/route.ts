import { json } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { generateDailyBriefing } from "@/lib/server/ai/insights";
import { logActivity } from "@/lib/server/activity";

export const maxDuration = 60;

/** Generate today's AI briefing from detected commitment patterns (Netlify AI Gateway). */
export const POST = withCtx(async (ctx) => {
  const briefing = await generateDailyBriefing(ctx.workspace.id, ctx.user.display_name);
  await logActivity({ workspaceId: ctx.workspace.id, actor: "ai", action: "insight.daily_briefing", entityType: "insight", summary: "Daily briefing generated" });
  return json({ briefing });
});
