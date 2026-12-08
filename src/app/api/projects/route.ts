import { z } from "zod";
import { json, readJson } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { listProjects } from "@/lib/server/queries";
import { query } from "@/lib/server/db";

export const GET = withCtx(async (ctx) => json({ projects: await listProjects(ctx.workspace.id) }));

export const POST = withCtx(async (ctx, req) => {
  const body = await readJson(req, z.object({ name: z.string().trim().min(1).max(120), description: z.string().trim().max(500).nullable().optional() }));
  const [project] = await query(
    `INSERT INTO projects (workspace_id, name, description) VALUES ($1,$2,$3)
     ON CONFLICT (workspace_id, lower(name)) DO UPDATE SET description = COALESCE(EXCLUDED.description, projects.description) RETURNING id, name`,
    [ctx.workspace.id, body.name, body.description ?? null],
  );
  return json({ project }, 201);
});
