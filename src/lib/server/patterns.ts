import "server-only";
import { query } from "./db";
import { EFFECTIVE_STATUS } from "./queries";
import type { Signal } from "@/lib/types";

const fmt = (date: string | Date) =>
  new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/**
 * Commitment pattern detection. These signals are computed deterministically from recorded meeting
 * data (no AI), so they are reproducible. The AI briefing then explains them in plain language.
 */
export async function detectSignals(workspaceId: string): Promise<Signal[]> {
  const signals: Signal[] = [];

  // 1. Overdue commitments (client promises first).
  const overdue = await query<{ id: string; normalized: string; due_date: string; owner: string | null; project: string | null; meeting_id: string; meeting_title: string }>(
    `SELECT c.id, c.normalized, c.due_date, o.name AS owner, p.name AS project, m.id AS meeting_id, m.title AS meeting_title
       FROM commitments c JOIN meetings m ON m.id = c.meeting_id
       LEFT JOIN people o ON o.id = c.owner_person_id LEFT JOIN projects p ON p.id = c.project_id
      WHERE c.workspace_id = $1 AND c.status IN ('open','in_progress') AND c.due_date < current_date
      ORDER BY c.due_date`,
    [workspaceId],
  );
  for (const c of overdue) {
    const days = Math.round((Date.now() - new Date(c.due_date + "T23:59:59Z").getTime()) / 86_400_000) + 0;
    signals.push({
      kind: "overdue",
      severity: /client|customer|promise/i.test(`${c.normalized} ${c.meeting_title}`) ? "high" : "medium",
      title: `Overdue: ${c.normalized}`,
      detail: `${c.owner ?? "Unassigned"} committed to this in "${c.meeting_title}" for ${fmt(c.due_date)}. It is ${Math.max(days, 1)} day${days === 1 ? "" : "s"} past due with no completion recorded.`,
      refs: [
        { type: "commitment", id: c.id, label: c.normalized },
        { type: "meeting", id: c.meeting_id, label: c.meeting_title },
      ],
    });
  }

  // 2. Missed / moved deadlines (repeated promises).
  const moved = await query<{ id: string; normalized: string; owner: string | null; changes: number; missed: number; first_due: string | null; due_date: string | null; status: string }>(
    `SELECT c.id, c.normalized, o.name AS owner, ${EFFECTIVE_STATUS("c")} AS status, c.due_date,
            count(cm.id)::int AS changes,
            count(cm.id) FILTER (WHERE cm.previous_due_date <= mm.occurred_at::date)::int AS missed,
            min(cm.previous_due_date) AS first_due
       FROM commitments c
       JOIN commitment_mentions cm ON cm.commitment_id = c.id AND cm.kind = 'deadline_changed'
       JOIN meetings mm ON mm.id = cm.meeting_id
       LEFT JOIN people o ON o.id = c.owner_person_id
      WHERE c.workspace_id = $1
      GROUP BY c.id, o.name`,
    [workspaceId],
  );
  for (const c of moved) {
    if (c.status === "fulfilled") continue;
    signals.push({
      kind: c.missed > 0 ? "missed_deadline" : "repeated_promise",
      severity: c.missed >= 2 ? "high" : "medium",
      title: c.missed > 0 ? `Deadline missed ${c.missed === 1 ? "once" : `${c.missed} times`}: ${c.normalized}` : `Deadline moved: ${c.normalized}`,
      detail: `${c.owner ?? "The owner"} has re-committed to this ${c.changes} time${c.changes === 1 ? "" : "s"}${c.first_due ? ` since the original ${fmt(c.first_due)} deadline` : ""}. Current deadline: ${c.due_date ? fmt(c.due_date) : "none"}.`,
      refs: [{ type: "commitment", id: c.id, label: c.normalized }],
    });
  }

  // 3. Repeated discussions without resolution: a project discussed in 3+ meetings that still has
  //    open work that has slipped (overdue or moved deadlines).
  const recurring = await query<{ id: string; name: string; meetings: { id: string; title: string; occurred_at: string }[]; open_slipped: number }>(
    `WITH pm AS (
       SELECT DISTINCT p.id AS project_id, x.meeting_id FROM projects p
       JOIN LATERAL (
         SELECT m.id AS meeting_id FROM meetings m WHERE m.project_id = p.id
         UNION SELECT d.meeting_id FROM decisions d WHERE d.project_id = p.id
         UNION SELECT c.meeting_id FROM commitments c WHERE c.project_id = p.id
         UNION SELECT cm.meeting_id FROM commitment_mentions cm JOIN commitments c ON c.id = cm.commitment_id WHERE c.project_id = p.id
       ) x ON true
       WHERE p.workspace_id = $1
     )
     SELECT p.id, p.name,
            json_agg(json_build_object('id', m.id, 'title', m.title, 'occurred_at', m.occurred_at) ORDER BY m.occurred_at) AS meetings,
            (SELECT count(*) FROM commitments c WHERE c.project_id = p.id AND c.status IN ('open','in_progress')
               AND (c.due_date < current_date OR EXISTS (SELECT 1 FROM commitment_mentions cm WHERE cm.commitment_id = c.id AND cm.kind IN ('deadline_changed','blocked'))))::int AS open_slipped
       FROM pm JOIN projects p ON p.id = pm.project_id JOIN meetings m ON m.id = pm.meeting_id
      WHERE m.occurred_at >= now() - interval '45 days'
      GROUP BY p.id, p.name
     HAVING count(*) >= 3`,
    [workspaceId],
  );
  for (const p of recurring) {
    if (p.open_slipped === 0) continue;
    const recent = p.meetings.slice(-3);
    signals.push({
      kind: "repeated_discussion",
      severity: p.meetings.length >= 4 ? "high" : "medium",
      title: `${p.name} keeps coming back without resolution`,
      detail: `Discussed in ${p.meetings.length} meetings (most recently ${recent.map((m) => `"${m.title}"`).join(", ")}), and ${p.open_slipped} related commitment${p.open_slipped === 1 ? " is" : "s are"} still open after slipping.`,
      refs: [{ type: "project", id: p.id, label: p.name }, ...recent.map((m) => ({ type: "meeting" as const, id: m.id, label: m.title }))],
    });
  }

  // 4. Blocked work.
  const blocked = await query<{ id: string; normalized: string; statement: string | null; meeting_id: string; meeting_title: string }>(
    `SELECT DISTINCT ON (c.id) c.id, c.normalized, cm.statement, m.id AS meeting_id, m.title AS meeting_title
       FROM commitments c JOIN commitment_mentions cm ON cm.commitment_id = c.id AND cm.kind = 'blocked'
       JOIN meetings m ON m.id = cm.meeting_id
      WHERE c.workspace_id = $1 AND c.status IN ('open','in_progress')
      ORDER BY c.id, m.occurred_at DESC`,
    [workspaceId],
  );
  for (const b of blocked) {
    signals.push({
      kind: "blocked",
      severity: "medium",
      title: `Blocked: ${b.normalized}`,
      detail: `Reported blocked in "${b.meeting_title}"${b.statement ? `: “${b.statement.replace(/^[^:]+:\s*/, "")}”` : "."}`,
      refs: [
        { type: "commitment", id: b.id, label: b.normalized },
        { type: "meeting", id: b.meeting_id, label: b.meeting_title },
      ],
    });
  }

  // 5. Unresolved responsibilities: open work without an owner, and questions raised more than once.
  const unowned = await query<{ id: string; title: string; kind: string }>(
    `SELECT id, normalized AS title, 'commitment' AS kind FROM commitments WHERE workspace_id = $1 AND owner_person_id IS NULL AND status IN ('open','in_progress')
     UNION ALL
     SELECT id, title, 'task' AS kind FROM tasks WHERE workspace_id = $1 AND owner_person_id IS NULL AND status <> 'completed'`,
    [workspaceId],
  );
  if (unowned.length) {
    signals.push({
      kind: "unresolved_responsibility",
      severity: "low",
      title: `${unowned.length} open item${unowned.length === 1 ? " has" : "s have"} no owner`,
      detail: unowned.slice(0, 3).map((u) => `“${u.title}”`).join(", ") + (unowned.length > 3 ? " and more." : "."),
      refs: unowned.slice(0, 3).map((u) => ({ type: u.kind as "task" | "commitment", id: u.id, label: u.title })),
    });
  }

  const questions = await query<{ question: string; meetings: { id: string; title: string }[] }>(
    `SELECT min(q.value) AS question, json_agg(json_build_object('id', m.id, 'title', m.title) ORDER BY m.occurred_at) AS meetings
       FROM meetings m, jsonb_array_elements_text(m.unresolved_questions) q(value)
      WHERE m.workspace_id = $1
      GROUP BY lower(regexp_replace(q.value, '[^a-zA-Z0-9]+', ' ', 'g'))
     HAVING count(*) >= 2`,
    [workspaceId],
  );
  for (const q of questions) {
    signals.push({
      kind: "recurring_question",
      severity: "medium",
      title: `Raised ${q.meetings.length} times, still unanswered`,
      detail: `“${q.question}” came up in ${q.meetings.map((m) => `"${m.title}"`).join(" and ")}.`,
      refs: q.meetings.map((m) => ({ type: "meeting" as const, id: m.id, label: m.title })),
    });
  }

  const rank = { high: 0, medium: 1, low: 2 };
  return signals.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
