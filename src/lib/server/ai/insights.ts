import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { query, queryOne } from "../db";
import { generateStructured } from "./client";
import { detectSignals } from "../patterns";
import { listCommitments } from "../queries";
import type { DailyBriefing, SignalRef } from "@/lib/types";

const RefSchema = z.object({
  type: z.enum(["meeting", "commitment", "decision", "project", "task", "person"]),
  id: z.string(),
  label: z.string(),
});

const BriefingSchema = z.object({
  greeting: z.string().describe("One short sentence, e.g. 'Good morning.'"),
  briefing: z
    .string()
    .describe("2-4 sentences summarising what needs attention today, with concrete counts and names from the data"),
  focus: z
    .array(z.object({ title: z.string(), detail: z.string(), refs: z.array(RefSchema) }))
    .describe("Up to 4 prioritised focus items. refs must be copied from the provided signals/commitments."),
});

const SYSTEM = `You write the daily accountability briefing for MINUTA, a meeting operating system.
Use ONLY the JSON data provided (stats, detected signals, overdue and upcoming commitments). Do not invent facts.
These are observations based on recorded meeting data, not independently verified facts; phrase accordingly ("recorded as", "has not been marked complete").
Be specific (names, items, dates), calm and direct. No hype. Copy refs exactly from the data; never create new ids.`;

export async function getLatestDailyBriefing(workspaceId: string): Promise<DailyBriefing | null> {
  const row = await queryOne<{ body: DailyBriefing; created_at: string; model: string }>(
    `SELECT body, created_at, model FROM ai_insights WHERE workspace_id = $1 AND kind = 'daily_briefing' ORDER BY created_at DESC LIMIT 1`,
    [workspaceId],
  );
  return row ? { ...row.body, generated_at: row.created_at, model: row.model } : null;
}

export async function generateDailyBriefing(workspaceId: string, userName: string): Promise<DailyBriefing> {
  const [signals, overdue, upcoming, stats] = await Promise.all([
    detectSignals(workspaceId),
    listCommitments(workspaceId, { status: "overdue" }),
    listCommitments(workspaceId, { status: "upcoming" }),
    queryOne<Record<string, number>>(
      `SELECT (SELECT count(*) FROM commitments WHERE workspace_id = $1 AND status IN ('open','in_progress'))::int AS active,
              (SELECT count(*) FROM commitments WHERE workspace_id = $1 AND status IN ('open','in_progress') AND due_date < current_date)::int AS overdue,
              (SELECT count(*) FROM commitments WHERE workspace_id = $1 AND status IN ('open','in_progress') AND due_date BETWEEN current_date AND current_date + 3)::int AS due_within_3_days,
              (SELECT count(*) FROM commitments WHERE workspace_id = $1 AND status = 'fulfilled' AND completed_at > now() - interval '7 days')::int AS fulfilled_last_7_days,
              (SELECT count(*) FROM meetings WHERE workspace_id = $1)::int AS meetings`,
      [workspaceId],
    ),
  ]);
  const compact = (c: (typeof overdue)[number]) => ({
    ref: { type: "commitment", id: c.id, label: c.normalized },
    owner: c.owner?.name ?? null,
    due: c.due_date,
    status: c.effective_status,
    source_meeting: c.meeting.title,
    deadline_changes: c.deadline_changes,
  });
  const data = {
    today: new Date().toISOString().slice(0, 10),
    user_first_name: userName === "Guest" ? null : userName.split(" ")[0],
    stats,
    signals: signals.slice(0, 10),
    overdue: overdue.slice(0, 8).map(compact),
    upcoming: upcoming.slice(0, 8).map(compact),
  };

  const { data: out, model } = await generateStructured({
    schema: BriefingSchema,
    system: SYSTEM,
    prompt: `Workspace data:\n${JSON.stringify(data, null, 1)}`,
    maxTokens: 3000,
    effort: "low",
  });

  // Keep only refs that exist in the input data.
  const known = new Set<string>();
  for (const s of signals) s.refs.forEach((r) => known.add(r.id));
  [...overdue, ...upcoming].forEach((c) => known.add(c.id));
  const focus = out.focus.slice(0, 4).map((f) => ({ ...f, refs: f.refs.filter((r) => known.has(r.id)) as SignalRef[] }));

  const body = { greeting: out.greeting, briefing: out.briefing, focus };
  const hash = createHash("sha256").update(JSON.stringify(data)).digest("hex");
  const [row] = await query<{ created_at: string }>(
    `INSERT INTO ai_insights (workspace_id, kind, title, body, model, input_hash) VALUES ($1, 'daily_briefing', $2, $3, $4, $5) RETURNING created_at`,
    [workspaceId, `Daily briefing ${data.today}`, JSON.stringify(body), model, hash],
  );
  return { ...body, generated_at: row.created_at, model };
}
