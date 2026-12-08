import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { query } from "../db";
import { EFFECTIVE_STATUS, toOrTsQuery } from "../queries";
import { generateText } from "./client";
import type { Source } from "@/lib/types";

/**
 * Meeting Memory: retrieval-augmented answers over the workspace's stored records.
 * We retrieve a small, relevant slice (full-text search + intent-based structured lookups) and send
 * only that to the model, with numbered sources it must cite. Nothing outside the retrieved records
 * may be presented as history.
 */

type Retrieved = { sources: Source[]; blocks: string[] };

const fmt = (d: string | Date | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "no date";

export async function retrieve(workspaceId: string, question: string): Promise<Retrieved> {
  const tsq = toOrTsQuery(question);
  const q = question.toLowerCase();
  const sources: Source[] = [];
  const blocks: string[] = [];
  const seen = new Set<string>();
  const push = (s: Omit<Source, "ref">, block: string) => {
    const key = `${s.type}:${s.id}`;
    if (seen.has(key) || sources.length >= 28) return;
    seen.add(key);
    const ref = `S${sources.length + 1}`;
    sources.push({ ...s, ref });
    blocks.push(`[${ref}] ${block}`);
  };

  const wantsCommitments = /commit|promis|unfinish|open|overdue|deadline|due|owe|responsib|who (is|was)|follow|pending|late|slip|miss/.test(q);
  const wantsRecent = /last week|this week|recent|lately|yesterday|today|last meeting|latest/.test(q);
  const wantsProblems = /problem|issue|repeated|recurr|keep|again|block|risk|stuck/.test(q);
  const wantsDecisions = /decid|decision|agree|chose|choice|plan/.test(q);

  // 1. Full-text search across decisions, commitments, meetings and transcripts.
  if (tsq) {
    const decisions = await query<{ id: string; title: string; explanation: string | null; status: string; decided_on: string; meeting_id: string; meeting_title: string; project: string | null }>(
      `SELECT d.id, d.title, d.explanation, d.status, d.decided_on, m.id AS meeting_id, m.title AS meeting_title, p.name AS project
         FROM decisions d JOIN meetings m ON m.id = d.meeting_id LEFT JOIN projects p ON p.id = d.project_id
        WHERE d.workspace_id = $1 AND (d.search @@ to_tsquery('english', $2) OR to_tsvector('english', coalesce(p.name,'')) @@ to_tsquery('english', $2))
        ORDER BY ts_rank(d.search, to_tsquery('english', $2)) DESC LIMIT 8`,
      [workspaceId, tsq],
    );
    for (const d of decisions) {
      push(
        { type: "decision", id: d.id, title: d.title, meeting_id: d.meeting_id, meeting_title: d.meeting_title, date: d.decided_on },
        `DECISION (${d.status}) on ${fmt(d.decided_on)} in "${d.meeting_title}"${d.project ? ` [project: ${d.project}]` : ""}: ${d.title}. ${d.explanation ?? ""}`,
      );
    }
    const commitments = await query<CommitmentRow>(
      `${COMMITMENT_ROW_SQL} WHERE c.workspace_id = $1 AND (c.search @@ to_tsquery('english', $2) OR to_tsvector('english', coalesce(p.name,'')) @@ to_tsquery('english', $2))
        ORDER BY ts_rank(c.search, to_tsquery('english', $2)) DESC LIMIT 10`,
      [workspaceId, tsq],
    );
    commitments.forEach((c) => pushCommitment(push, c));

    const meetings = await query<{ id: string; title: string; occurred_at: string; summary: string | null; unresolved: string[] }>(
      `SELECT m.id, m.title, m.occurred_at, m.summary, m.unresolved_questions AS unresolved
         FROM meetings m WHERE m.workspace_id = $1 AND m.search @@ to_tsquery('english', $2)
        ORDER BY ts_rank(m.search, to_tsquery('english', $2)) DESC LIMIT 5`,
      [workspaceId, tsq],
    );
    meetings.forEach((m) => pushMeeting(push, m));

    const excerpts = await query<{ meeting_id: string; title: string; occurred_at: string; snippet: string }>(
      `SELECT m.id AS meeting_id, m.title, m.occurred_at,
              ts_headline('english', t.content, to_tsquery('english', $2), 'MaxFragments=3, MaxWords=40, MinWords=15, FragmentDelimiter=" … "') AS snippet
         FROM transcripts t JOIN meetings m ON m.id = t.meeting_id
        WHERE m.workspace_id = $1 AND t.search @@ to_tsquery('english', $2)
        ORDER BY ts_rank(t.search, to_tsquery('english', $2)) DESC LIMIT 4`,
      [workspaceId, tsq],
    );
    for (const e of excerpts) {
      e.snippet = e.snippet.replace(/<\/?b>/g, "");
      push(
        { type: "transcript", id: e.meeting_id, title: `Transcript: ${e.title}`, meeting_id: e.meeting_id, meeting_title: e.title, date: e.occurred_at, snippet: e.snippet },
        `TRANSCRIPT EXCERPT from "${e.title}" (${fmt(e.occurred_at)}): ${e.snippet}`,
      );
    }
  }

  // 2. Intent-based structured lookups.
  if (wantsCommitments || wantsProblems || sources.length < 4) {
    const open = await query<CommitmentRow>(
      `${COMMITMENT_ROW_SQL} WHERE c.workspace_id = $1 AND c.status IN ('open','in_progress')
        ORDER BY c.due_date NULLS LAST LIMIT 15`,
      [workspaceId],
    );
    open.forEach((c) => pushCommitment(push, c));
  }
  if (wantsRecent || sources.length < 4) {
    const recent = await query<{ id: string; title: string; occurred_at: string; summary: string | null; unresolved: string[] }>(
      `SELECT id, title, occurred_at, summary, unresolved_questions AS unresolved FROM meetings
        WHERE workspace_id = $1 AND occurred_at >= now() - interval '14 days' ORDER BY occurred_at DESC LIMIT 6`,
      [workspaceId],
    );
    recent.forEach((m) => pushMeeting(push, m));
  }
  if (wantsDecisions && sources.filter((s) => s.type === "decision").length === 0) {
    const decisions = await query<{ id: string; title: string; explanation: string | null; status: string; decided_on: string; meeting_id: string; meeting_title: string }>(
      `SELECT d.id, d.title, d.explanation, d.status, d.decided_on, m.id AS meeting_id, m.title AS meeting_title
         FROM decisions d JOIN meetings m ON m.id = d.meeting_id WHERE d.workspace_id = $1 ORDER BY d.decided_on DESC LIMIT 8`,
      [workspaceId],
    );
    for (const d of decisions) {
      push(
        { type: "decision", id: d.id, title: d.title, meeting_id: d.meeting_id, meeting_title: d.meeting_title, date: d.decided_on },
        `DECISION (${d.status}) on ${fmt(d.decided_on)} in "${d.meeting_title}": ${d.title}. ${d.explanation ?? ""}`,
      );
    }
  }
  return { sources, blocks };
}

type CommitmentRow = {
  id: string; normalized: string; original_statement: string; owner: string | null; due_date: string | null; status: string;
  project: string | null; meeting_id: string; meeting_title: string; occurred_at: string; history: string | null; evidence: string | null;
};

const COMMITMENT_ROW_SQL = `
  SELECT c.id, c.normalized, c.original_statement, o.name AS owner, c.due_date, ${EFFECTIVE_STATUS("c")} AS status, p.name AS project,
         m.id AS meeting_id, m.title AS meeting_title, m.occurred_at, c.completion_evidence AS evidence,
         (SELECT string_agg(cm.kind || ' in "' || mm.title || '"' || coalesce(' (' || cm.previous_due_date || ' -> ' || cm.new_due_date || ')', ''), '; ' ORDER BY mm.occurred_at)
            FROM commitment_mentions cm JOIN meetings mm ON mm.id = cm.meeting_id WHERE cm.commitment_id = c.id AND cm.kind <> 'origin') AS history
    FROM commitments c JOIN meetings m ON m.id = c.meeting_id
    LEFT JOIN people o ON o.id = c.owner_person_id LEFT JOIN projects p ON p.id = c.project_id`;

function pushCommitment(push: (s: Omit<Source, "ref">, block: string) => void, c: CommitmentRow) {
  push(
    { type: "commitment", id: c.id, title: c.normalized, meeting_id: c.meeting_id, meeting_title: c.meeting_title, date: c.occurred_at },
    `COMMITMENT (status: ${c.status}) by ${c.owner ?? "unassigned"}, due ${c.due_date ?? "no date"}${c.project ? ` [project: ${c.project}]` : ""}: ${c.normalized}. Said in "${c.meeting_title}" (${fmt(c.occurred_at)}): "${c.original_statement}".${c.history ? ` Later: ${c.history}.` : ""}${c.evidence ? ` Completion evidence: ${c.evidence}` : ""}`,
  );
}

function pushMeeting(push: (s: Omit<Source, "ref">, block: string) => void, m: { id: string; title: string; occurred_at: string; summary: string | null; unresolved: string[] }) {
  push(
    { type: "meeting", id: m.id, title: m.title, meeting_id: m.id, meeting_title: m.title, date: m.occurred_at },
    `MEETING "${m.title}" on ${fmt(m.occurred_at)}. Summary: ${m.summary ?? "not analysed"}${m.unresolved?.length ? ` Unresolved questions: ${m.unresolved.join(" | ")}` : ""}`,
  );
}

const SYSTEM = `You are MINUTA's meeting memory assistant for a team. Answer questions using ONLY the numbered records provided in <records>. These records are the team's stored meeting history.

Rules:
- Cite every factual claim with its source tag in square brackets, e.g. [S3]. Use multiple tags when needed, e.g. [S1][S4].
- If the records do not contain the answer, say clearly that MINUTA has no record of it. Never guess or invent meetings, decisions, owners, dates or promises.
- Statuses such as "overdue" or "fulfilled" reflect what was recorded in MINUTA, not independently verified facts. Say "recorded as" when it matters.
- Today's date is provided; use it for "last week", "approaching" and similar.
- Be concise and useful: lead with the direct answer, then short supporting bullets. Use plain Markdown (bold, bullets). No headings larger than ###.`;

export async function answerQuestion(args: {
  workspaceId: string;
  question: string;
  history: Anthropic.MessageParam[];
}): Promise<{ text: string; sources: Source[]; model: string }> {
  const { sources, blocks } = await retrieve(args.workspaceId, args.question);
  const today = new Date().toISOString().slice(0, 10);
  const content = `Today is ${today}.

<records>
${blocks.length ? blocks.join("\n") : "(no matching records)"}
</records>

Question: ${args.question}`;
  const { text, model } = await generateText({
    system: SYSTEM,
    messages: [...args.history.slice(-6), { role: "user", content }],
    maxTokens: 4000,
    effort: "low",
  });
  // Keep only sources the answer actually cites (fall back to all retrieved if none are cited).
  const cited = new Set(Array.from(text.matchAll(/\[(S\d+)\]/g)).map((m) => m[1]));
  const used = sources.filter((s) => cited.has(s.ref));
  return { text, sources: used.length ? used : [], model };
}
