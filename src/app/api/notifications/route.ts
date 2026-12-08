import { json } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query } from "@/lib/server/db";

/** Notifications are derived from live data: overdue and due-soon commitments, blocked tasks, recent AI activity. */
export const GET = withCtx(async (ctx) => {
  const ws = ctx.workspace.id;
  const [deadlines, blocked, activity] = await Promise.all([
    query(
      `SELECT c.id, c.normalized AS title, c.due_date, o.name AS owner,
              CASE WHEN c.due_date < current_date THEN 'overdue' ELSE 'due_soon' END AS kind
         FROM commitments c LEFT JOIN people o ON o.id = c.owner_person_id
        WHERE c.workspace_id = $1 AND c.status IN ('open','in_progress') AND c.due_date <= current_date + 2
        ORDER BY c.due_date LIMIT 10`,
      [ws],
    ),
    query(`SELECT id, title FROM tasks WHERE workspace_id = $1 AND status = 'blocked' LIMIT 5`, [ws]),
    query(`SELECT id, summary, created_at, entity_type, entity_id FROM activity_logs WHERE workspace_id = $1 AND actor = 'ai' ORDER BY created_at DESC LIMIT 5`, [ws]),
  ]);
  return json({ deadlines, blocked, activity });
});
