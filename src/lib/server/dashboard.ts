import "server-only";
import { queryOne } from "./db";
import { listActivity, listCommitments, listMeetings } from "./queries";
import { detectSignals } from "./patterns";
import { getLatestDailyBriefing } from "./ai/insights";
import { gatewayConfigured } from "./ai/client";
import type { DashboardData } from "@/lib/types";
import type { Ctx } from "./session";

export async function getDashboard(ctx: Ctx): Promise<DashboardData> {
  const ws = ctx.workspace.id;
  const [stats, upcoming, overdue, recent, activity, signals, briefing] = await Promise.all([
    queryOne<DashboardData["stats"]>(
      `SELECT
         (SELECT count(*) FROM meetings WHERE workspace_id = $1)::int AS meetings,
         (SELECT count(*) FROM decisions WHERE workspace_id = $1)::int AS decisions,
         (SELECT count(*) FROM commitments WHERE workspace_id = $1 AND status IN ('open','in_progress'))::int AS active_commitments,
         (SELECT count(*) FROM commitments WHERE workspace_id = $1 AND status = 'fulfilled')::int AS fulfilled_commitments,
         (SELECT count(*) FROM commitments WHERE workspace_id = $1 AND status IN ('open','in_progress') AND due_date < current_date)::int AS overdue_commitments,
         (SELECT count(*) FROM commitments WHERE workspace_id = $1 AND status IN ('open','in_progress') AND due_date BETWEEN current_date AND current_date + 7)::int AS due_soon,
         (SELECT count(*) FROM commitment_mentions cm JOIN commitments c ON c.id = cm.commitment_id JOIN meetings m ON m.id = cm.meeting_id
           WHERE c.workspace_id = $1 AND cm.kind = 'deadline_changed' AND cm.previous_due_date <= m.occurred_at::date)::int AS missed_deadlines,
         (SELECT count(*) FROM tasks WHERE workspace_id = $1 AND status <> 'completed')::int AS open_tasks,
         -- Follow-through: share of commitments that came due (or were closed) and were fulfilled.
         (SELECT CASE WHEN count(*) = 0 THEN NULL
                      ELSE round(100.0 * count(*) FILTER (WHERE status = 'fulfilled') / count(*)) END
            FROM commitments WHERE workspace_id = $1
             AND (status IN ('fulfilled','abandoned') OR (status IN ('open','in_progress') AND due_date < current_date)))::int AS follow_through_score`,
      [ws],
    ),
    listCommitments(ws, { status: "upcoming" }),
    listCommitments(ws, { status: "overdue" }),
    listMeetings(ws, { limit: 5 }),
    listActivity(ws, 10),
    detectSignals(ws),
    getLatestDailyBriefing(ws),
  ]);
  return {
    workspace: { id: ctx.workspace.id, name: ctx.workspace.name, is_demo: ctx.workspace.is_demo },
    stats: stats!,
    upcoming,
    overdue,
    recent_meetings: recent,
    activity,
    signals,
    briefing,
    ai_available: gatewayConfigured(),
  };
}
