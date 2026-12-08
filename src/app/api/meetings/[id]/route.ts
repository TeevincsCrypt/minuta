import { z } from "zod";
import { assertUuid, HttpError, json, readJson } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { getMeeting } from "@/lib/server/queries";
import { query } from "@/lib/server/db";
import { logActivity } from "@/lib/server/activity";

export const GET = withCtx<{ id: string }>(async (ctx, _req, { id }) => {
  assertUuid(id);
  const meeting = await getMeeting(ctx.workspace.id, id);
  if (!meeting) throw new HttpError(404, "Meeting not found");
  return json({ meeting });
});

export const PATCH = withCtx<{ id: string }>(async (ctx, req, { id }) => {
  assertUuid(id);
  const body = await readJson(
    req,
    z.object({ title: z.string().trim().min(1).max(200).optional(), meeting_type: z.string().trim().max(60).optional(), discard_draft: z.boolean().optional() }),
  );
  const rows = await query(
    `UPDATE meetings SET title = COALESCE($3, title), meeting_type = COALESCE($4, meeting_type),
            draft_analysis = CASE WHEN $5 THEN NULL ELSE draft_analysis END, updated_at = now()
      WHERE id = $1 AND workspace_id = $2 RETURNING id`,
    [id, ctx.workspace.id, body.title ?? null, body.meeting_type ?? null, body.discard_draft ?? false],
  );
  if (!rows.length) throw new HttpError(404, "Meeting not found");
  return json({ ok: true });
});

/** Deletes the meeting, its transcript and everything extracted from it. */
export const DELETE = withCtx<{ id: string }>(async (ctx, _req, { id }) => {
  assertUuid(id);
  const rows = await query<{ title: string }>(`DELETE FROM meetings WHERE id = $1 AND workspace_id = $2 RETURNING title`, [id, ctx.workspace.id]);
  if (!rows.length) throw new HttpError(404, "Meeting not found");
  await logActivity({ workspaceId: ctx.workspace.id, action: "meeting.deleted", entityType: "meeting", summary: `Meeting "${rows[0].title}" and its records were deleted` });
  return json({ ok: true });
});
