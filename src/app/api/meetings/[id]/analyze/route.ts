import { assertUuid, HttpError, json } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query, queryOne } from "@/lib/server/db";
import { analyzeTranscript } from "@/lib/server/ai/analyze";

export const maxDuration = 60;

/**
 * Run AI meeting analysis through Netlify AI Gateway. The validated result is stored as a draft on
 * the meeting; nothing is written to decisions/commitments/tasks until the user reviews and applies it.
 */
export const POST = withCtx<{ id: string }>(async (ctx, _req, { id }) => {
  assertUuid(id);
  const meeting = await queryOne<{ id: string; title: string; occurred_at: string; content: string | null; participants: string[] }>(
    `SELECT m.id, m.title, m.occurred_at, t.content,
            COALESCE((SELECT array_agg(p.name) FROM meeting_participants mp JOIN people p ON p.id = mp.person_id WHERE mp.meeting_id = m.id), '{}') AS participants
       FROM meetings m LEFT JOIN transcripts t ON t.meeting_id = m.id
      WHERE m.id = $1 AND m.workspace_id = $2`,
    [id, ctx.workspace.id],
  );
  if (!meeting) throw new HttpError(404, "Meeting not found");
  if (!meeting.content) throw new HttpError(400, "This meeting has no transcript to analyse");
  try {
    const draft = await analyzeTranscript({
      workspaceId: ctx.workspace.id,
      meetingId: id,
      title: meeting.title,
      occurredAt: new Date(meeting.occurred_at),
      participantHints: meeting.participants,
      transcript: meeting.content,
    });
    await query(`UPDATE meetings SET draft_analysis = $3, updated_at = now() WHERE id = $1 AND workspace_id = $2`, [id, ctx.workspace.id, JSON.stringify(draft)]);
    return json({ draft });
  } catch (error) {
    await query(`UPDATE meetings SET analysis_status = CASE WHEN analysis_status = 'pending' THEN 'failed' ELSE analysis_status END WHERE id = $1`, [id]);
    throw error;
  }
});
