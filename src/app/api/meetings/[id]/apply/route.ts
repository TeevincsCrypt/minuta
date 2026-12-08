import { assertUuid, HttpError, json, readJson } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { queryOne } from "@/lib/server/db";
import { applyAnalysis, ApplySchema } from "@/lib/server/apply-analysis";
import type { MeetingAnalysisDraft } from "@/lib/types";

/** Persist the user-reviewed analysis: decisions, commitments, tasks and follow-ups on earlier commitments. */
export const POST = withCtx<{ id: string }>(async (ctx, req, { id }) => {
  assertUuid(id);
  const input = await readJson(req, ApplySchema);
  const row = await queryOne<{ draft_analysis: MeetingAnalysisDraft | null }>(
    `SELECT draft_analysis FROM meetings WHERE id = $1 AND workspace_id = $2`,
    [id, ctx.workspace.id],
  );
  if (!row) throw new HttpError(404, "Meeting not found");
  if (!row.draft_analysis) throw new HttpError(409, "There is no AI analysis to apply. Run the analysis first.");
  const result = await applyAnalysis({ workspaceId: ctx.workspace.id, meetingId: id, input, draft: row.draft_analysis });
  return json({ result });
});
