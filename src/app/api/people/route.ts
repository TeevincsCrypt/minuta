import { z } from "zod";
import { json, readJson } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { listPeople, listProjects } from "@/lib/server/queries";
import { query } from "@/lib/server/db";

export const GET = withCtx(async (ctx) => json({ people: await listPeople(ctx.workspace.id), projects: await listProjects(ctx.workspace.id) }));

export const POST = withCtx(async (ctx, req) => {
  const body = await readJson(req, z.object({ name: z.string().trim().min(1).max(120), title: z.string().trim().max(120).nullable().optional(), email: z.string().email().nullable().optional() }));
  const [person] = await query(
    `INSERT INTO people (workspace_id, name, title, email) VALUES ($1,$2,$3,$4)
     ON CONFLICT (workspace_id, lower(name)) DO UPDATE SET title = COALESCE(EXCLUDED.title, people.title) RETURNING id, name`,
    [ctx.workspace.id, body.name, body.title ?? null, body.email ?? null],
  );
  return json({ person }, 201);
});
