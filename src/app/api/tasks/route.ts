import { z } from "zod";
import { HttpError, json, readJson } from "@/lib/server/http";
import { searchParam, withCtx } from "@/lib/server/route";
import { listTasks } from "@/lib/server/queries";
import { query, queryOne } from "@/lib/server/db";
import { logActivity } from "@/lib/server/activity";

export const GET = withCtx(async (ctx, req) =>
  json({
    tasks: await listTasks(ctx.workspace.id, {
      status: searchParam(req, "status"),
      ownerId: searchParam(req, "owner"),
      projectId: searchParam(req, "project"),
    }),
  }),
);

const CreateSchema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().max(2000).nullable().optional(),
  owner_person_id: z.string().uuid().nullable().optional(),
  project_id: z.string().uuid().nullable().optional(),
  commitment_id: z.string().uuid().nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
});

export const POST = withCtx(async (ctx, req) => {
  const body = await readJson(req, CreateSchema);
  const ws = ctx.workspace.id;
  // Every referenced id must belong to this workspace.
  for (const [table, id] of [["people", body.owner_person_id], ["projects", body.project_id], ["commitments", body.commitment_id]] as const) {
    if (id && !(await queryOne(`SELECT 1 FROM ${table} WHERE id = $1 AND workspace_id = $2`, [id, ws]))) throw new HttpError(400, `Unknown ${table} reference`);
  }
  let meetingId: string | null = null;
  if (body.commitment_id) meetingId = (await queryOne<{ meeting_id: string }>(`SELECT meeting_id FROM commitments WHERE id = $1`, [body.commitment_id]))?.meeting_id ?? null;
  const [task] = await query<{ id: string }>(
    `INSERT INTO tasks (workspace_id, title, description, owner_person_id, project_id, commitment_id, meeting_id, due_date, priority)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [ws, body.title, body.description ?? null, body.owner_person_id ?? null, body.project_id ?? null, body.commitment_id ?? null, meetingId, body.due_date ?? null, body.priority],
  );
  await logActivity({ workspaceId: ws, action: "task.created", entityType: "task", entityId: task.id, summary: `Task “${body.title}” created` });
  return json({ task }, 201);
});
