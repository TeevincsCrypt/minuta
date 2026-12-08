import "server-only";
import { z } from "zod";
import { query } from "../db";
import { generateStructured } from "./client";
import { detectSignals } from "../patterns";
import { listCommitments, listDecisions } from "../queries";
import { logActivity } from "../activity";

export const BriefingRequestSchema = z.object({
  title: z.string().trim().min(1).max(200),
  project_id: z.string().uuid().nullable().optional(),
  participant_ids: z.array(z.string().uuid()).max(30).optional(),
  notes: z.string().max(2000).optional(),
});

const Item = z.object({ text: z.string(), ref: z.string().nullable().describe("Source ref like R4, or null") });

export const MeetingBriefingSchema = z.object({
  headline: z.string().describe("One or two sentences: what this meeting must accomplish given the history"),
  outstanding_commitments: z.array(Item),
  previous_decisions: z.array(Item),
  unresolved_questions: z.array(Item),
  approaching_deadlines: z.array(Item),
  follow_ups: z.array(Item).describe("Topics requiring follow-up (repeated discussions, slipped work, blockers)"),
  agenda: z.array(z.object({ item: z.string(), reason: z.string(), minutes: z.number().int(), ref: z.string().nullable() })),
});
export type MeetingBriefing = z.infer<typeof MeetingBriefingSchema> & {
  sources: Record<string, { type: string; id: string; label: string }>;
  title: string;
  model: string;
  generated_at: string;
};

const SYSTEM = `You prepare pre-meeting briefings for MINUTA. Use ONLY the records provided; every item must reference a record ref (R1, R2...) when it comes from one.
If a section has nothing relevant, return an empty list for it. Do not invent commitments, decisions or deadlines.
Suggested agenda: 3-6 items, ordered by urgency, with realistic minute allocations, focused on resolving open loops (overdue promises, repeated discussions, unanswered questions).
Statuses reflect what was recorded in MINUTA, not independently verified facts.`;

export async function generateMeetingBriefing(workspaceId: string, input: z.infer<typeof BriefingRequestSchema>): Promise<MeetingBriefing & { id: string }> {
  const projectId = input.project_id ?? null;
  const participants = input.participant_ids ?? [];

  const [commitments, decisions, signals, questions, people, project] = await Promise.all([
    listCommitments(workspaceId, { status: "active" }),
    listDecisions(workspaceId, projectId ? { projectId } : {}),
    detectSignals(workspaceId),
    query<{ id: string; title: string; occurred_at: string; questions: string[] }>(
      `SELECT id, title, occurred_at, unresolved_questions AS questions FROM meetings
        WHERE workspace_id = $1 AND jsonb_array_length(unresolved_questions) > 0 AND ($2::uuid IS NULL OR project_id = $2)
        ORDER BY occurred_at DESC LIMIT 8`,
      [workspaceId, projectId],
    ),
    query<{ id: string; name: string }>(`SELECT id, name FROM people WHERE workspace_id = $1 AND id = ANY($2::uuid[])`, [workspaceId, participants]),
    projectId ? query<{ name: string }>(`SELECT name FROM projects WHERE workspace_id = $1 AND id = $2`, [workspaceId, projectId]) : Promise.resolve([]),
  ]);

  const relevant = commitments.filter((c) => {
    if (!projectId && participants.length === 0) return true;
    return (projectId && c.project?.id === projectId) || (c.owner && participants.includes(c.owner.id));
  });

  const sources: MeetingBriefing["sources"] = {};
  const lines: string[] = [];
  let n = 0;
  const ref = (type: string, id: string, label: string) => {
    const r = `R${++n}`;
    sources[r] = { type, id, label };
    return r;
  };
  for (const c of relevant.slice(0, 25)) {
    lines.push(
      `${ref("commitment", c.id, c.normalized)} COMMITMENT [${c.effective_status}] ${c.normalized} — owner ${c.owner?.name ?? "unassigned"}, due ${c.due_date ?? "none"}, from "${c.meeting.title}", deadline moved ${c.deadline_changes}x`,
    );
  }
  for (const d of decisions.slice(0, 12)) {
    lines.push(`${ref("decision", d.id, d.title)} DECISION [${d.status}] ${d.decided_on}: ${d.title} (in "${d.meeting.title}")`);
  }
  for (const m of questions) {
    const r = ref("meeting", m.id, m.title);
    for (const q of m.questions) lines.push(`${r} UNRESOLVED QUESTION from "${m.title}" (${m.occurred_at.toString().slice(0, 10)}): ${q}`);
  }
  for (const s of signals.slice(0, 8)) {
    const first = s.refs[0];
    lines.push(`${first ? ref(first.type, first.id, first.label) : `R${++n}`} PATTERN (${s.kind}, ${s.severity}): ${s.title} — ${s.detail}`);
  }

  const prompt = `Upcoming meeting: "${input.title}"
Date today: ${new Date().toISOString().slice(0, 10)}
Project focus: ${project[0]?.name ?? "none specified"}
Participants: ${people.map((p) => p.name).join(", ") || "not specified"}
Organizer notes: ${input.notes?.trim() || "none"}

<records>
${lines.join("\n") || "(no historical records yet)"}
</records>`;

  const { data, model } = await generateStructured({ schema: MeetingBriefingSchema, system: SYSTEM, prompt, maxTokens: 6000, effort: "medium" });
  const clean = (items: { text: string; ref: string | null }[]) => items.map((i) => ({ ...i, ref: i.ref && sources[i.ref] ? i.ref : null }));
  const body = {
    ...data,
    outstanding_commitments: clean(data.outstanding_commitments),
    previous_decisions: clean(data.previous_decisions),
    unresolved_questions: clean(data.unresolved_questions),
    approaching_deadlines: clean(data.approaching_deadlines),
    follow_ups: clean(data.follow_ups),
    agenda: data.agenda.map((a) => ({ ...a, ref: a.ref && sources[a.ref] ? a.ref : null })),
    sources,
    title: input.title,
    model,
    generated_at: new Date().toISOString(),
  };
  const [row] = await query<{ id: string }>(
    `INSERT INTO ai_insights (workspace_id, kind, title, body, model) VALUES ($1, 'meeting_briefing', $2, $3, $4) RETURNING id`,
    [workspaceId, input.title, JSON.stringify(body), model],
  );
  await logActivity({ workspaceId, actor: "ai", action: "briefing.created", entityType: "briefing", entityId: row.id, summary: `Briefing prepared for "${input.title}"` });
  return { ...body, id: row.id };
}
