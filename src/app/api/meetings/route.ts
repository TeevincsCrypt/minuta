import { z } from "zod";
import { json, readJson } from "@/lib/server/http";
import { searchParam, withCtx } from "@/lib/server/route";
import { listMeetings } from "@/lib/server/queries";
import { transaction } from "@/lib/server/db";
import { logActivity } from "@/lib/server/activity";

export const GET = withCtx(async (ctx, req) =>
  json({ meetings: await listMeetings(ctx.workspace.id, { q: searchParam(req, "q"), projectId: searchParam(req, "project") }) }),
);

const CreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  occurred_at: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)),
  meeting_type: z.string().trim().max(60).default("general"),
  duration_minutes: z.number().int().min(1).max(1440).nullable().optional(),
  participants: z.array(z.string().trim().min(1).max(120)).max(50).default([]),
  transcript: z.string().trim().min(40, "Transcript is too short to analyse").max(200_000, "Transcript is too long (200k characters max)"),
  source: z.enum(["transcript", "audio"]).default("transcript"),
  audio_filename: z.string().max(255).nullable().optional(),
});

/** Create a meeting from a pasted/uploaded transcript (or a transcript produced from an audio upload). */
export const POST = withCtx(async (ctx, req) => {
  const body = await readJson(req, CreateSchema);
  const occurredAt = new Date(body.occurred_at.length === 16 ? `${body.occurred_at}:00Z` : body.occurred_at);
  const meeting = await transaction(async (tx) => {
    const [m] = await tx.query<{ id: string }>(
      `INSERT INTO meetings (workspace_id, title, meeting_type, occurred_at, duration_minutes, source, analysis_status)
       VALUES ($1,$2,$3,$4,$5,$6,'pending') RETURNING id`,
      [ctx.workspace.id, body.title, body.meeting_type || "general", occurredAt.toISOString(), body.duration_minutes ?? null, body.source],
    );
    await tx.query(`INSERT INTO transcripts (meeting_id, content, format, word_count, audio_filename) VALUES ($1,$2,$3,$4,$5)`, [
      m.id, body.transcript, body.source === "audio" ? "transcribed-audio" : "plain", body.transcript.split(/\s+/).length, body.audio_filename ?? null,
    ]);
    for (const name of body.participants) {
      const [p] = await tx.query<{ id: string }>(
        `INSERT INTO people (workspace_id, name) VALUES ($1, $2)
         ON CONFLICT (workspace_id, lower(name)) DO UPDATE SET name = people.name RETURNING id`,
        [ctx.workspace.id, name],
      );
      await tx.query(`INSERT INTO meeting_participants (meeting_id, person_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [m.id, p.id]);
    }
    await logActivity({ workspaceId: ctx.workspace.id, action: "meeting.created", entityType: "meeting", entityId: m.id, summary: `Meeting "${body.title}" added` }, tx);
    return m;
  });
  return json({ meeting }, 201);
});
