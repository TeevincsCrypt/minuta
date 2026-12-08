import { json } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query } from "@/lib/server/db";
import { listProjects } from "@/lib/server/queries";

/** Follow-through reporting, computed directly from Netlify Database records. */
export const GET = withCtx(async (ctx) => {
  const ws = ctx.workspace.id;
  const [people, projects, weekly, outcomes] = await Promise.all([
    query(
      `SELECT p.id, p.name, p.color, p.title,
              count(c.id)::int AS total,
              count(c.id) FILTER (WHERE c.status = 'fulfilled')::int AS fulfilled,
              count(c.id) FILTER (WHERE c.status = 'fulfilled' AND c.due_date IS NOT NULL AND c.completed_at::date <= c.due_date)::int AS on_time,
              count(c.id) FILTER (WHERE c.status IN ('open','in_progress') AND c.due_date < current_date)::int AS overdue,
              count(c.id) FILTER (WHERE c.status IN ('open','in_progress') AND (c.due_date IS NULL OR c.due_date >= current_date))::int AS open,
              count(c.id) FILTER (WHERE c.status = 'abandoned')::int AS abandoned,
              (SELECT count(*) FROM commitment_mentions cm JOIN commitments c2 ON c2.id = cm.commitment_id JOIN meetings mm ON mm.id = cm.meeting_id
                WHERE c2.owner_person_id = p.id AND cm.kind = 'deadline_changed' AND cm.previous_due_date <= mm.occurred_at::date)::int AS missed_deadlines
         FROM people p LEFT JOIN commitments c ON c.owner_person_id = p.id
        WHERE p.workspace_id = $1 GROUP BY p.id ORDER BY count(c.id) DESC, p.name`,
      [ws],
    ),
    listProjects(ws),
    query(
      `SELECT to_char(w.week, 'YYYY-MM-DD') AS week,
              (SELECT count(*) FROM meetings m WHERE m.workspace_id = $1 AND date_trunc('week', m.occurred_at) = w.week)::int AS meetings,
              (SELECT count(*) FROM commitments c WHERE c.workspace_id = $1 AND date_trunc('week', c.created_at) = w.week)::int AS commitments_made,
              (SELECT count(*) FROM commitments c WHERE c.workspace_id = $1 AND c.status = 'fulfilled' AND date_trunc('week', c.completed_at) = w.week)::int AS commitments_fulfilled
         FROM generate_series(date_trunc('week', now()) - interval '7 weeks', date_trunc('week', now()), interval '1 week') AS w(week)
        ORDER BY w.week`,
      [ws],
    ),
    query(
      `SELECT CASE WHEN status IN ('open','in_progress') AND due_date < current_date THEN 'overdue' ELSE status END AS status, count(*)::int AS count
         FROM commitments WHERE workspace_id = $1 GROUP BY 1`,
      [ws],
    ),
  ]);
  return json({ people, projects, weekly, outcomes });
});
