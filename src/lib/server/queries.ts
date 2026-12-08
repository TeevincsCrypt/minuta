import "server-only";
import { query, queryOne } from "./db";
import type {
  ActivityItem,
  Commitment,
  Decision,
  MeetingDetail,
  MeetingListItem,
  Mention,
  Person,
  Project,
  Task,
} from "@/lib/types";

// ---------------------------------------------------------------------------------------------
// Commitments
// ---------------------------------------------------------------------------------------------

/** "overdue" is derived at read time: open/in-progress with a due date before today. */
export const EFFECTIVE_STATUS = (alias: string) =>
  `CASE WHEN ${alias}.status IN ('open','in_progress') AND ${alias}.due_date < current_date THEN 'overdue' ELSE ${alias}.status END`;

const COMMITMENT_SELECT = `
  SELECT c.id, c.original_statement, c.normalized, c.due_date, c.due_text, c.status,
         ${EFFECTIVE_STATUS("c")} AS effective_status,
         c.completion_evidence, c.completed_at, c.created_at, c.updated_at,
         CASE WHEN o.id IS NULL THEN NULL ELSE json_build_object('id', o.id, 'name', o.name, 'color', o.color, 'title', o.title) END AS owner,
         CASE WHEN p.id IS NULL THEN NULL ELSE json_build_object('id', p.id, 'name', p.name, 'color', p.color) END AS project,
         json_build_object('id', m.id, 'title', m.title, 'occurred_at', m.occurred_at) AS meeting,
         CASE WHEN d.id IS NULL THEN NULL ELSE json_build_object('id', d.id, 'title', d.title) END AS decision,
         CASE WHEN pc.id IS NULL THEN NULL ELSE json_build_object('id', pc.id, 'normalized', pc.normalized, 'effective_status', ${EFFECTIVE_STATUS("pc")}) END AS previous,
         (SELECT count(*) FROM commitment_mentions cm WHERE cm.commitment_id = c.id AND cm.kind <> 'origin')::int AS mention_count,
         (SELECT count(*) FROM commitment_mentions cm WHERE cm.commitment_id = c.id AND cm.kind = 'deadline_changed')::int AS deadline_changes,
         (SELECT count(*) FROM commitment_mentions cm JOIN meetings mm ON mm.id = cm.meeting_id
           WHERE cm.commitment_id = c.id AND cm.kind = 'deadline_changed' AND cm.previous_due_date IS NOT NULL
             AND cm.previous_due_date <= mm.occurred_at::date)::int AS missed_deadlines,
         (SELECT count(*) FROM tasks t WHERE t.commitment_id = c.id)::int AS task_count
    FROM commitments c
    JOIN meetings m ON m.id = c.meeting_id
    LEFT JOIN people o ON o.id = c.owner_person_id
    LEFT JOIN projects p ON p.id = c.project_id
    LEFT JOIN decisions d ON d.id = c.decision_id
    LEFT JOIN commitments pc ON pc.id = c.previous_commitment_id`;

export type CommitmentFilter = {
  status?: string; // effective status or "active" | "repeated" | "upcoming" | "new"
  ownerId?: string;
  projectId?: string;
  meetingId?: string;
  q?: string;
  ids?: string[];
};

export async function listCommitments(workspaceId: string, f: CommitmentFilter = {}): Promise<Commitment[]> {
  const where = ["c.workspace_id = $1"];
  const params: unknown[] = [workspaceId];
  const add = (clause: string, value: unknown) => {
    params.push(value);
    where.push(clause.replace("?", `$${params.length}`));
  };
  if (f.ownerId) add("c.owner_person_id = ?", f.ownerId);
  if (f.projectId) add("c.project_id = ?", f.projectId);
  if (f.meetingId) add("c.meeting_id = ?", f.meetingId);
  if (f.ids) add("c.id = ANY(?::uuid[])", f.ids);
  if (f.q?.trim()) {
    params.push(`%${f.q.trim()}%`);
    where.push(`(c.normalized ILIKE $${params.length} OR c.original_statement ILIKE $${params.length})`);
  }
  switch (f.status) {
    case "overdue":
      where.push(`c.status IN ('open','in_progress') AND c.due_date < current_date`);
      break;
    case "active":
      where.push(`c.status IN ('open','in_progress')`);
      break;
    case "upcoming":
      where.push(`c.status IN ('open','in_progress') AND c.due_date >= current_date AND c.due_date <= current_date + 7`);
      break;
    case "new":
      where.push(`c.created_at >= now() - interval '7 days'`);
      break;
    case "repeated":
      where.push(`(c.previous_commitment_id IS NOT NULL OR EXISTS (SELECT 1 FROM commitment_mentions cm WHERE cm.commitment_id = c.id AND cm.kind IN ('repeated','deadline_changed')))`);
      break;
    case "fulfilled":
    case "abandoned":
      add("c.status = ?", f.status);
      break;
    case "open":
    case "in_progress":
      add("c.status = ?", f.status);
      where.push(`(c.due_date IS NULL OR c.due_date >= current_date)`);
      break;
  }
  return query<Commitment>(
    `${COMMITMENT_SELECT} WHERE ${where.join(" AND ")}
     ORDER BY CASE ${EFFECTIVE_STATUS("c")} WHEN 'overdue' THEN 0 WHEN 'in_progress' THEN 1 WHEN 'open' THEN 2 ELSE 3 END,
              c.due_date NULLS LAST, c.created_at DESC`,
    params,
  );
}

export async function getCommitment(workspaceId: string, id: string): Promise<Commitment | null> {
  const c = await queryOne<Commitment>(`${COMMITMENT_SELECT} WHERE c.workspace_id = $1 AND c.id = $2`, [workspaceId, id]);
  if (!c) return null;
  c.mentions = await query<Mention>(
    `SELECT cm.id, cm.kind, cm.statement, cm.previous_due_date, cm.new_due_date,
            json_build_object('id', m.id, 'title', m.title, 'occurred_at', m.occurred_at) AS meeting
       FROM commitment_mentions cm JOIN meetings m ON m.id = cm.meeting_id
      WHERE cm.commitment_id = $1
      ORDER BY m.occurred_at, cm.created_at`,
    [id],
  );
  c.related = await query(
    `SELECT r.id, r.normalized, ${EFFECTIVE_STATUS("r")} AS effective_status,
            CASE WHEN r.id = c.previous_commitment_id THEN 'builds on' ELSE 'followed by' END AS relation
       FROM commitments c JOIN commitments r ON (r.id = c.previous_commitment_id OR r.previous_commitment_id = c.id)
      WHERE c.id = $1`,
    [id],
  );
  c.tasks = await listTasks(workspaceId, { commitmentId: id });
  return c;
}

// ---------------------------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------------------------

const TASK_SELECT = `
  SELECT t.id, t.title, t.description, t.due_date, t.priority, t.status, t.completed_at, t.created_at,
         (t.status <> 'completed' AND t.due_date < current_date) AS is_overdue,
         CASE WHEN o.id IS NULL THEN NULL ELSE json_build_object('id', o.id, 'name', o.name, 'color', o.color) END AS owner,
         CASE WHEN p.id IS NULL THEN NULL ELSE json_build_object('id', p.id, 'name', p.name, 'color', p.color) END AS project,
         CASE WHEN m.id IS NULL THEN NULL ELSE json_build_object('id', m.id, 'title', m.title) END AS meeting,
         CASE WHEN c.id IS NULL THEN NULL ELSE json_build_object('id', c.id, 'normalized', c.normalized) END AS commitment
    FROM tasks t
    LEFT JOIN people o ON o.id = t.owner_person_id
    LEFT JOIN projects p ON p.id = t.project_id
    LEFT JOIN meetings m ON m.id = t.meeting_id
    LEFT JOIN commitments c ON c.id = t.commitment_id`;

export async function listTasks(
  workspaceId: string,
  f: { status?: string; ownerId?: string; projectId?: string; meetingId?: string; commitmentId?: string } = {},
): Promise<Task[]> {
  const where = ["t.workspace_id = $1"];
  const params: unknown[] = [workspaceId];
  const add = (clause: string, value: unknown) => {
    params.push(value);
    where.push(clause.replace("?", `$${params.length}`));
  };
  if (f.ownerId) add("t.owner_person_id = ?", f.ownerId);
  if (f.projectId) add("t.project_id = ?", f.projectId);
  if (f.meetingId) add("t.meeting_id = ?", f.meetingId);
  if (f.commitmentId) add("t.commitment_id = ?", f.commitmentId);
  if (f.status === "overdue") where.push(`t.status <> 'completed' AND t.due_date < current_date`);
  else if (f.status === "open") where.push(`t.status <> 'completed'`);
  else if (f.status) add("t.status = ?", f.status);
  return query<Task>(
    `${TASK_SELECT} WHERE ${where.join(" AND ")}
     ORDER BY (t.status = 'completed'), CASE t.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
              t.due_date NULLS LAST, t.created_at DESC`,
    params,
  );
}

// ---------------------------------------------------------------------------------------------
// Decisions
// ---------------------------------------------------------------------------------------------

const DECISION_SELECT = `
  SELECT d.id, d.title, d.explanation, d.status, d.decided_on,
         json_build_object('id', m.id, 'title', m.title, 'occurred_at', m.occurred_at) AS meeting,
         CASE WHEN p.id IS NULL THEN NULL ELSE json_build_object('id', p.id, 'name', p.name, 'color', p.color) END AS project,
         COALESCE((SELECT json_agg(json_build_object('id', pe.id, 'name', pe.name, 'color', pe.color) ORDER BY pe.name)
                     FROM people pe WHERE pe.id = ANY(d.involved_person_ids)), '[]'::json) AS people,
         (SELECT count(*) FROM commitments c WHERE c.decision_id = d.id)::int AS commitment_count
    FROM decisions d
    JOIN meetings m ON m.id = d.meeting_id
    LEFT JOIN projects p ON p.id = d.project_id`;

export async function listDecisions(
  workspaceId: string,
  f: { q?: string; projectId?: string; meetingId?: string; status?: string } = {},
): Promise<Decision[]> {
  const where = ["d.workspace_id = $1"];
  const params: unknown[] = [workspaceId];
  let order = "d.decided_on DESC, d.created_at DESC";
  if (f.projectId) {
    params.push(f.projectId);
    where.push(`d.project_id = $${params.length}`);
  }
  if (f.meetingId) {
    params.push(f.meetingId);
    where.push(`d.meeting_id = $${params.length}`);
  }
  if (f.status) {
    params.push(f.status);
    where.push(`d.status = $${params.length}`);
  }
  if (f.q?.trim()) {
    const tsq = toOrTsQuery(f.q);
    params.push(`%${f.q.trim()}%`);
    const like = `$${params.length}`;
    if (tsq) {
      params.push(tsq);
      const t = `$${params.length}`;
      where.push(`(d.search @@ to_tsquery('english', ${t}) OR d.title ILIKE ${like} OR p.name ILIKE ${like} OR m.title ILIKE ${like})`);
      order = `ts_rank(d.search, to_tsquery('english', ${t})) DESC, d.decided_on DESC`;
    } else {
      where.push(`(d.title ILIKE ${like} OR d.explanation ILIKE ${like})`);
    }
  }
  return query<Decision>(`${DECISION_SELECT} WHERE ${where.join(" AND ")} ORDER BY ${order}`, params);
}

const STOPWORDS = new Set(
  "a an and are as at be by did do does for from had has have how i in is it its me my of on or our so that the their them then there these they this to was we were what when where which who whom why will with would you your about any all can could should still last week".split(
    " ",
  ),
);

/** Turn free text into an OR'ed tsquery ("product | launch") so partial matches still rank. */
export function toOrTsQuery(text: string): string | null {
  const words = Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 2 && !STOPWORDS.has(w)),
    ),
  ).slice(0, 12);
  return words.length ? words.map((w) => `${w}:*`).join(" | ") : null;
}

// ---------------------------------------------------------------------------------------------
// Meetings
// ---------------------------------------------------------------------------------------------

const MEETING_SELECT = `
  SELECT m.id, m.title, m.meeting_type, m.occurred_at, m.duration_minutes, m.source, m.summary, m.analysis_status, m.is_sample,
         CASE WHEN p.id IS NULL THEN NULL ELSE json_build_object('id', p.id, 'name', p.name, 'color', p.color) END AS project,
         COALESCE((SELECT json_agg(json_build_object('id', pe.id, 'name', pe.name, 'color', pe.color, 'title', pe.title) ORDER BY pe.name)
                     FROM meeting_participants mp JOIN people pe ON pe.id = mp.person_id WHERE mp.meeting_id = m.id), '[]'::json) AS participants,
         (SELECT count(*) FROM decisions d WHERE d.meeting_id = m.id)::int AS decision_count,
         (SELECT count(*) FROM commitments c WHERE c.meeting_id = m.id)::int AS commitment_count,
         (SELECT count(*) FROM tasks t WHERE t.meeting_id = m.id)::int AS task_count
    FROM meetings m
    LEFT JOIN projects p ON p.id = m.project_id`;

export async function listMeetings(workspaceId: string, f: { q?: string; projectId?: string; limit?: number } = {}): Promise<MeetingListItem[]> {
  const where = ["m.workspace_id = $1"];
  const params: unknown[] = [workspaceId];
  if (f.projectId) {
    params.push(f.projectId);
    where.push(`m.project_id = $${params.length}`);
  }
  if (f.q?.trim()) {
    params.push(`%${f.q.trim()}%`);
    where.push(`(m.title ILIKE $${params.length} OR m.summary ILIKE $${params.length})`);
  }
  params.push(f.limit ?? 200);
  return query<MeetingListItem>(`${MEETING_SELECT} WHERE ${where.join(" AND ")} ORDER BY m.occurred_at DESC LIMIT $${params.length}`, params);
}

export async function getMeeting(workspaceId: string, id: string): Promise<MeetingDetail | null> {
  const meeting = await queryOne<MeetingDetail>(
    `SELECT base.*, m.topics, m.unresolved_questions, m.ai_model, m.draft_analysis,
            (SELECT json_build_object('content', t.content, 'word_count', t.word_count, 'audio_filename', t.audio_filename)
               FROM transcripts t WHERE t.meeting_id = m.id) AS transcript
       FROM (${MEETING_SELECT} WHERE m.workspace_id = $1 AND m.id = $2) base
       JOIN meetings m ON m.id = base.id`,
    [workspaceId, id],
  );
  if (!meeting) return null;
  const [decisions, commitments, tasks, followUps] = await Promise.all([
    listDecisions(workspaceId, { meetingId: id }),
    listCommitments(workspaceId, { meetingId: id }),
    listTasks(workspaceId, { meetingId: id }),
    query<{ commitment_id: string; mention: Mention }>(
      `SELECT cm.commitment_id,
              json_build_object('id', cm.id, 'kind', cm.kind, 'statement', cm.statement, 'previous_due_date', cm.previous_due_date,
                                'new_due_date', cm.new_due_date,
                                'meeting', json_build_object('id', m.id, 'title', m.title, 'occurred_at', m.occurred_at)) AS mention
         FROM commitment_mentions cm JOIN meetings m ON m.id = cm.meeting_id
        WHERE cm.meeting_id = $1 AND cm.kind <> 'origin'`,
      [id],
    ),
  ]);
  meeting.decisions = decisions;
  meeting.commitments = commitments;
  meeting.tasks = tasks;
  const followCommitments = followUps.length
    ? await listCommitments(workspaceId, { ids: followUps.map((f) => f.commitment_id) })
    : [];
  meeting.follow_ups = followUps
    .map((f) => ({ commitment: followCommitments.find((c) => c.id === f.commitment_id)!, mention: f.mention }))
    .filter((f) => f.commitment);
  return meeting;
}

// ---------------------------------------------------------------------------------------------
// People / projects / activity
// ---------------------------------------------------------------------------------------------

export async function listPeople(workspaceId: string): Promise<Person[]> {
  return query<Person>(
    `SELECT pe.id, pe.name, pe.email, pe.title, pe.color,
            (SELECT count(*) FROM meeting_participants mp WHERE mp.person_id = pe.id)::int AS meeting_count,
            (SELECT count(*) FROM commitments c WHERE c.owner_person_id = pe.id AND c.status IN ('open','in_progress'))::int AS open_commitments
       FROM people pe WHERE pe.workspace_id = $1 ORDER BY pe.name`,
    [workspaceId],
  );
}

export async function listProjects(workspaceId: string): Promise<Project[]> {
  return query<Project>(
    `SELECT p.id, p.name, p.description, p.color, p.status,
            (SELECT count(DISTINCT x.mid) FROM (
               SELECT m.id AS mid FROM meetings m WHERE m.project_id = p.id
               UNION SELECT d.meeting_id FROM decisions d WHERE d.project_id = p.id
               UNION SELECT c.meeting_id FROM commitments c WHERE c.project_id = p.id
               UNION SELECT cm.meeting_id FROM commitment_mentions cm JOIN commitments c ON c.id = cm.commitment_id WHERE c.project_id = p.id
            ) x)::int AS meeting_count,
            (SELECT count(*) FROM commitments c WHERE c.project_id = p.id AND c.status IN ('open','in_progress'))::int AS open_commitments
       FROM projects p WHERE p.workspace_id = $1 ORDER BY p.name`,
    [workspaceId],
  );
}

export async function listActivity(workspaceId: string, limit = 12): Promise<ActivityItem[]> {
  return query<ActivityItem>(
    `SELECT id, actor, action, entity_type, entity_id, summary, created_at
       FROM activity_logs WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT $2`,
    [workspaceId, limit],
  );
}
