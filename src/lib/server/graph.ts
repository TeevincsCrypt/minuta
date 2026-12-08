import "server-only";
import { query } from "./db";
import { EFFECTIVE_STATUS } from "./queries";
import type { GraphEdge, GraphNode } from "@/lib/types";

/**
 * The Commitment Graph is built strictly from foreign-key relationships in Netlify Database:
 * meetings → decisions → commitments → owners / tasks, plus commitment_mentions (follow-ups in later
 * meetings) and previous_commitment_id (commitments that build on earlier ones).
 */
export async function buildGraph(workspaceId: string, opts: { projectId?: string | null; includeDone?: boolean } = {}) {
  const projectId = opts.projectId ?? null;
  const [meetings, decisions, commitments, mentions, tasks] = await Promise.all([
    query<{ id: string; title: string; occurred_at: string; meeting_type: string; project_id: string | null }>(
      `SELECT id, title, occurred_at, meeting_type, project_id FROM meetings WHERE workspace_id = $1 ORDER BY occurred_at`,
      [workspaceId],
    ),
    query<{ id: string; title: string; status: string; meeting_id: string; project_id: string | null; decided_on: string }>(
      `SELECT id, title, status, meeting_id, project_id, decided_on FROM decisions WHERE workspace_id = $1`,
      [workspaceId],
    ),
    query<{ id: string; normalized: string; status: string; meeting_id: string; decision_id: string | null; previous_commitment_id: string | null;
      owner_id: string | null; owner_name: string | null; owner_color: string | null; project_id: string | null; due_date: string | null }>(
      `SELECT c.id, c.normalized, ${EFFECTIVE_STATUS("c")} AS status, c.meeting_id, c.decision_id, c.previous_commitment_id,
              o.id AS owner_id, o.name AS owner_name, o.color AS owner_color, c.project_id, c.due_date
         FROM commitments c LEFT JOIN people o ON o.id = c.owner_person_id WHERE c.workspace_id = $1`,
      [workspaceId],
    ),
    query<{ id: string; commitment_id: string; meeting_id: string; kind: string; new_due_date: string | null }>(
      `SELECT cm.id, cm.commitment_id, cm.meeting_id, cm.kind, cm.new_due_date
         FROM commitment_mentions cm JOIN commitments c ON c.id = cm.commitment_id
        WHERE c.workspace_id = $1 AND cm.kind <> 'origin'`,
      [workspaceId],
    ),
    query<{ id: string; title: string; status: string; commitment_id: string | null; is_overdue: boolean }>(
      `SELECT id, title, status, commitment_id, (status <> 'completed' AND due_date < current_date) AS is_overdue
         FROM tasks WHERE workspace_id = $1 AND commitment_id IS NOT NULL`,
      [workspaceId],
    ),
  ]);

  // Scope to a project: its commitments/decisions plus every meeting they touch.
  let keepCommitments = commitments;
  let keepDecisions = decisions;
  if (projectId) {
    keepCommitments = commitments.filter((c) => c.project_id === projectId);
    keepDecisions = decisions.filter((d) => d.project_id === projectId || keepCommitments.some((c) => c.decision_id === d.id));
  }
  if (!opts.includeDone) {
    // Hide fulfilled commitments with no follow-up relationships to keep the graph legible.
    keepCommitments = keepCommitments.filter(
      (c) => c.status !== "fulfilled" || mentions.some((m) => m.commitment_id === c.id) || commitments.some((x) => x.previous_commitment_id === c.id),
    );
  }
  const commitmentIds = new Set(keepCommitments.map((c) => c.id));
  const meetingIds = new Set<string>([
    ...keepDecisions.map((d) => d.meeting_id),
    ...keepCommitments.map((c) => c.meeting_id),
    ...mentions.filter((m) => commitmentIds.has(m.commitment_id)).map((m) => m.meeting_id),
    ...(projectId ? meetings.filter((m) => m.project_id === projectId).map((m) => m.id) : meetings.map((m) => m.id)),
  ]);

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const edgeIds = new Set<string>();
  const edge = (e: GraphEdge) => {
    if (edgeIds.has(e.id)) return;
    edgeIds.add(e.id);
    edges.push(e);
  };

  for (const m of meetings.filter((m) => meetingIds.has(m.id))) {
    nodes.push({ id: `meeting:${m.id}`, kind: "meeting", label: m.title, sublabel: m.meeting_type, date: m.occurred_at, entityId: m.id });
  }
  for (const d of keepDecisions) {
    nodes.push({ id: `decision:${d.id}`, kind: "decision", label: d.title, status: d.status, date: d.decided_on, entityId: d.id });
    edge({ id: `e:m-d:${d.id}`, source: `meeting:${d.meeting_id}`, target: `decision:${d.id}`, label: "decided", kind: "decided" });
  }
  const people = new Map<string, { name: string; color: string | null }>();
  for (const c of keepCommitments) {
    nodes.push({ id: `commitment:${c.id}`, kind: "commitment", label: c.normalized, status: c.status, date: c.due_date, entityId: c.id });
    if (c.decision_id && keepDecisions.some((d) => d.id === c.decision_id)) {
      edge({ id: `e:d-c:${c.id}`, source: `decision:${c.decision_id}`, target: `commitment:${c.id}`, label: "commitment", kind: "leads_to" });
      if (!keepDecisions.some((d) => d.id === c.decision_id && d.meeting_id === c.meeting_id)) {
        edge({ id: `e:m-c:${c.id}`, source: `meeting:${c.meeting_id}`, target: `commitment:${c.id}`, label: "promised", kind: "promised" });
      }
    } else {
      edge({ id: `e:m-c:${c.id}`, source: `meeting:${c.meeting_id}`, target: `commitment:${c.id}`, label: "promised", kind: "promised" });
    }
    if (c.owner_id) {
      people.set(c.owner_id, { name: c.owner_name!, color: c.owner_color });
      edge({ id: `e:c-p:${c.id}`, source: `commitment:${c.id}`, target: `person:${c.owner_id}`, label: "owner", kind: "owned_by" });
    }
    if (c.previous_commitment_id && commitmentIds.has(c.previous_commitment_id)) {
      edge({ id: `e:c-c:${c.id}`, source: `commitment:${c.previous_commitment_id}`, target: `commitment:${c.id}`, label: "builds on", kind: "builds_on" });
    }
  }
  for (const [id, p] of people) {
    nodes.push({ id: `person:${id}`, kind: "person", label: p.name, color: p.color ?? undefined, entityId: id });
  }
  for (const t of tasks.filter((t) => t.commitment_id && commitmentIds.has(t.commitment_id))) {
    nodes.push({ id: `task:${t.id}`, kind: "task", label: t.title, status: t.is_overdue ? "overdue" : t.status, entityId: t.id });
    edge({ id: `e:c-t:${t.id}`, source: `commitment:${t.commitment_id}`, target: `task:${t.id}`, label: "task", kind: "tracked_by" });
  }
  for (const m of mentions.filter((m) => commitmentIds.has(m.commitment_id) && meetingIds.has(m.meeting_id))) {
    const label = { deadline_changed: "deadline moved", fulfilled: "reported done", blocked: "blocked", progress: "progress", repeated: "repeated", follow_up: "follow-up" }[m.kind] ?? m.kind;
    edge({
      id: `e:f:${m.id}`,
      source: `commitment:${m.commitment_id}`,
      target: `meeting:${m.meeting_id}`,
      label,
      kind: "follow_up",
      emphasis: m.kind === "deadline_changed" || m.kind === "blocked",
    });
  }
  return { nodes, edges };
}
