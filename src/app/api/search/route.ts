import { json } from "@/lib/server/http";
import { searchParam, withCtx } from "@/lib/server/route";
import { query } from "@/lib/server/db";
import { EFFECTIVE_STATUS, toOrTsQuery } from "@/lib/server/queries";

/** Global search across meetings, decisions, commitments, tasks and people. */
export const GET = withCtx(async (ctx, req) => {
  const q = (searchParam(req, "q") ?? "").trim();
  if (q.length < 2) return json({ results: [] });
  const like = `%${q}%`;
  const tsq = toOrTsQuery(q);
  const results = await query(
    `(SELECT 'meeting' AS type, m.id, m.title AS title, to_char(m.occurred_at, 'Mon DD') AS meta, NULL AS status
        FROM meetings m WHERE m.workspace_id = $1 AND (m.title ILIKE $2 OR ($3::text IS NOT NULL AND m.search @@ to_tsquery('english', $3)))
       ORDER BY m.occurred_at DESC LIMIT 5)
     UNION ALL
     (SELECT 'decision', d.id, d.title, to_char(d.decided_on, 'Mon DD'), d.status
        FROM decisions d WHERE d.workspace_id = $1 AND (d.title ILIKE $2 OR ($3::text IS NOT NULL AND d.search @@ to_tsquery('english', $3)))
       ORDER BY d.decided_on DESC LIMIT 5)
     UNION ALL
     (SELECT 'commitment', c.id, c.normalized, coalesce(to_char(c.due_date, 'Mon DD'), ''), ${EFFECTIVE_STATUS("c")}
        FROM commitments c WHERE c.workspace_id = $1 AND (c.normalized ILIKE $2 OR ($3::text IS NOT NULL AND c.search @@ to_tsquery('english', $3)))
       ORDER BY c.due_date NULLS LAST LIMIT 6)
     UNION ALL
     (SELECT 'task', t.id, t.title, coalesce(to_char(t.due_date, 'Mon DD'), ''), t.status
        FROM tasks t WHERE t.workspace_id = $1 AND t.title ILIKE $2 LIMIT 5)
     UNION ALL
     (SELECT 'person', p.id, p.name, coalesce(p.title, ''), NULL FROM people p WHERE p.workspace_id = $1 AND p.name ILIKE $2 LIMIT 4)`,
    [ctx.workspace.id, like, tsq],
  );
  return json({ results });
});
