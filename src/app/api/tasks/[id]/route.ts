import { z } from "zod";
import { assertUuid, HttpError, json, readJson } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query, queryOne } from "@/lib/server/db";
import { logActivity } from "@/lib/server/activity";

const PatchSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  owner_person_id: z.string().uuid().nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  status: z.enum(["not_started", "in_progress", "completed", "blocked"]).optional(),
});

export const PATCH = withCtx<{ id: string }>(async (ctx, req, { id }) => {
  assertUuid(id);
  const body = await readJson(req, PatchSchema);
  const before = await queryOne<{ title: string; status: string }>(`SELECT title, status FROM tasks WHERE id = $1 AND workspace_id = $2`, [id, ctx.workspace.id]);
  if (!before) throw new HttpError(404, "Task not found");
  if (body.owner_person_id && !(await queryOne(`SELECT 1 FROM people WHERE id = $1 AND workspace_id = $2`, [body.owner_person_id, ctx.workspace.id])))
    throw new HttpError(400, "Unknown owner");
  const sets = ["updated_at = now()"];
  const params: unknown[] = [id, ctx.workspace.id];
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined) continue;
    params.push(value);
    sets.push(`${key} = $${params.length}`);
  }
  if (body.status) sets.push(body.status === "completed" ? "completed_at = COALESCE(completed_at, now())" : "completed_at = NULL");
  await query(`UPDATE tasks SET ${sets.join(", ")} WHERE id = $1 AND workspace_id = $2`, params);
  if (body.status && body.status !== before.status)
    await logActivity({ workspaceId: ctx.workspace.id, action: `task.${body.status}`, entityType: "task", entityId: id, summary: `Task “${before.title}” → ${body.status.replace("_", " ")}` });
  else if (body.owner_person_id !== undefined)
    await logActivity({ workspaceId: ctx.workspace.id, action: "task.reassigned", entityType: "task", entityId: id, summary: `Task “${before.title}” reassigned` });
  return json({ ok: true });
});

export const DELETE = withCtx<{ id: string }>(async (ctx, _req, { id }) => {
  assertUuid(id);
  const rows = await query<{ title: string }>(`DELETE FROM tasks WHERE id = $1 AND workspace_id = $2 RETURNING title`, [id, ctx.workspace.id]);
  if (!rows.length) throw new HttpError(404, "Task not found");
  await logActivity({ workspaceId: ctx.workspace.id, action: "task.deleted", entityType: "task", summary: `Task “${rows[0].title}” deleted` });
  return json({ ok: true });
});
