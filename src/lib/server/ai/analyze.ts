import "server-only";
import { z } from "zod";
import { generateStructured } from "./client";
import { query } from "../db";
import type { MeetingAnalysisDraft } from "@/lib/types";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable()
  .describe("Absolute date YYYY-MM-DD, resolved relative to the meeting date, or null if no deadline was stated");

export const AnalysisSchema = z.object({
  summary: z.string().describe("3-5 sentence factual summary of the meeting"),
  meeting_type: z.string().describe("Short label such as planning, team sync, client, design review, 1:1, retro"),
  project: z.string().nullable().describe("Name of the main project discussed. Reuse an existing project name when it matches."),
  participants: z.array(z.string()).describe("Full names of people who spoke or were clearly present"),
  topics: z.array(z.object({ title: z.string(), detail: z.string() })).describe("2-6 important discussion topics"),
  decisions: z.array(
    z.object({
      title: z.string().describe("The decision as a short imperative statement"),
      explanation: z.string().describe("Context and reasoning, from the conversation only"),
      people: z.array(z.string()).describe("Names of people involved in making the decision"),
      project: z.string().nullable(),
      quote: z.string().nullable().describe("Short verbatim excerpt that shows the decision was made"),
    }),
  ),
  commitments: z.array(
    z.object({
      original_statement: z.string().describe("The exact words of the promise, verbatim from the transcript"),
      normalized: z.string().describe("Normalized commitment, e.g. 'Finish the landing page redesign'"),
      owner: z.string().nullable().describe("Full name of the person who made the promise"),
      due_date: isoDate,
      due_text: z.string().nullable().describe("The deadline as spoken, e.g. 'by Wednesday'"),
      project: z.string().nullable(),
      decision_index: z.number().int().nullable().describe("Index into decisions[] if this commitment implements a decision"),
      related_commitment_ref: z
        .string()
        .nullable()
        .describe("Ref (e.g. C3) of an EXISTING commitment this new one builds on or replaces, otherwise null"),
    }),
  ),
  action_items: z.array(
    z.object({
      title: z.string(),
      description: z.string().nullable(),
      owner: z.string().nullable(),
      due_date: isoDate,
      priority: z.enum(["low", "medium", "high", "urgent"]),
      commitment_index: z.number().int().nullable().describe("Index into commitments[] if this task delivers a commitment"),
    }),
  ),
  unresolved_questions: z.array(z.string()),
  commitment_updates: z
    .array(
      z.object({
        commitment_ref: z.string().describe("Ref of an EXISTING open commitment, e.g. C2"),
        kind: z.enum(["fulfilled", "progress", "repeated", "deadline_changed", "blocked", "follow_up"]),
        evidence: z.string().describe("Verbatim excerpt from this transcript that supports the update"),
        new_due_date: isoDate,
      }),
    )
    .describe("Only for existing commitments that are explicitly discussed in this transcript"),
});

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function calendarFrom(date: Date) {
  const lines: string[] = [];
  for (let i = -7; i <= 21; i++) {
    const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + i));
    const label = i === 0 ? " (meeting day)" : "";
    lines.push(`${d.toISOString().slice(0, 10)} ${WEEKDAYS[d.getUTCDay()]}${label}`);
  }
  return lines.join("\n");
}

const SYSTEM = `You are MINUTA's meeting intelligence engine. You read meeting transcripts and extract decisions, commitments and action items for an accountability system.

Rules:
- Extract only what the transcript supports. Never invent people, dates, decisions or promises.
- A commitment is a first-person promise by a specific person to do something ("I'll...", "We'll have X by..."). Suggestions, wishes and questions are not commitments.
- A decision is an explicit agreement or choice the group made ("let's go with...", "decided:", "agreed").
- Resolve relative deadlines ("by Wednesday", "next Friday", "end of week") to absolute dates using the calendar provided; "by <weekday>" means the next such weekday after the meeting date. If no deadline was stated, use null.
- Use the participants' full names as written in the workspace directory when the transcript uses first names.
- For existing open commitments (refs C1, C2, ...), report an update only if this transcript explicitly discusses that commitment: fulfilled (clearly done), progress, deadline_changed (a new date was promised; give new_due_date), blocked, repeated (promised again), or follow_up. Quote the transcript as evidence.
- If a new promise restates or extends an existing commitment, prefer a commitment_update (deadline_changed / repeated) over creating a duplicate commitment.
- Keep the summary factual and neutral.`;

export async function analyzeTranscript(args: {
  workspaceId: string;
  meetingId?: string;
  title: string;
  occurredAt: Date;
  participantHints: string[];
  transcript: string;
}): Promise<MeetingAnalysisDraft> {
  const [people, projects, open] = await Promise.all([
    query<{ name: string; title: string | null }>(`SELECT name, title FROM people WHERE workspace_id = $1 ORDER BY name`, [args.workspaceId]),
    query<{ name: string }>(`SELECT name FROM projects WHERE workspace_id = $1 ORDER BY name`, [args.workspaceId]),
    query<{ id: string; normalized: string; owner: string | null; due_date: string | null; status: string; meeting_title: string }>(
      `SELECT c.id, c.normalized, o.name AS owner, c.due_date, c.status, m.title AS meeting_title
         FROM commitments c LEFT JOIN people o ON o.id = c.owner_person_id JOIN meetings m ON m.id = c.meeting_id
        WHERE c.workspace_id = $1 AND c.status IN ('open','in_progress') AND ($2::uuid IS NULL OR c.meeting_id <> $2)
        ORDER BY c.due_date NULLS LAST LIMIT 60`,
      [args.workspaceId, args.meetingId ?? null],
    ),
  ]);

  const refs: MeetingAnalysisDraft["refs"] = {};
  const openLines = open.map((c, i) => {
    const ref = `C${i + 1}`;
    refs[ref] = { id: c.id, normalized: c.normalized, owner: c.owner, due_date: c.due_date };
    return `${ref}: ${c.normalized} — owner: ${c.owner ?? "unassigned"}, due: ${c.due_date ?? "none"}, status: ${c.status}, from "${c.meeting_title}"`;
  });

  const meetingDate = args.occurredAt.toISOString().slice(0, 10);
  const prompt = `Meeting title: ${args.title}
Meeting date: ${meetingDate} (${WEEKDAYS[args.occurredAt.getUTCDay()]})
Participants listed by the user: ${args.participantHints.length ? args.participantHints.join(", ") : "not provided"}

Workspace directory (people): ${people.length ? people.map((p) => `${p.name}${p.title ? ` (${p.title})` : ""}`).join("; ") : "empty"}
Existing projects: ${projects.length ? projects.map((p) => p.name).join("; ") : "none yet"}

Existing open commitments from earlier meetings:
${openLines.length ? openLines.join("\n") : "none"}

Calendar for resolving deadlines:
${calendarFrom(args.occurredAt)}

<transcript>
${args.transcript}
</transcript>`;

  const { data, model } = await generateStructured({
    schema: AnalysisSchema,
    system: SYSTEM,
    prompt,
    maxTokens: 16000,
    effort: "medium",
  });

  // Defensive post-validation: drop references the model was not given and out-of-range indexes.
  const commitments = data.commitments.map((c) => ({
    ...c,
    decision_index: c.decision_index !== null && c.decision_index >= 0 && c.decision_index < data.decisions.length ? c.decision_index : null,
    related_commitment_ref: c.related_commitment_ref && refs[c.related_commitment_ref] ? c.related_commitment_ref : null,
  }));
  return {
    ...data,
    commitments,
    action_items: data.action_items.map((a) => ({
      ...a,
      commitment_index: a.commitment_index !== null && a.commitment_index >= 0 && a.commitment_index < commitments.length ? a.commitment_index : null,
    })),
    commitment_updates: data.commitment_updates.filter((u) => refs[u.commitment_ref]),
    refs,
    model,
    generated_at: new Date().toISOString(),
  };
}
