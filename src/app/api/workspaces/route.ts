import { z } from "zod";
import { handler, json, readJson } from "@/lib/server/http";
import { getCtx, getOrCreateSessionUser, getSessionUser, listWorkspaces, setActiveWorkspace } from "@/lib/server/session";
import { createWorkspace } from "@/lib/server/workspaces";
import { query } from "@/lib/server/db";

export const GET = handler(async () => {
  const user = await getSessionUser();
  if (!user) return json({ user: null, workspaces: [], current: null });
  const ctx = await getCtx();
  return json({ user, workspaces: await listWorkspaces(user.id), current: ctx?.workspace ?? null });
});

const CreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  display_name: z.string().trim().max(60).optional(),
});

export const POST = handler(async (req: Request) => {
  const body = await readJson(req, CreateSchema);
  const user = await getOrCreateSessionUser(body.display_name || "Guest");
  if (body.display_name && user.display_name !== body.display_name) {
    await query(`UPDATE users SET display_name = $2 WHERE id = $1`, [user.id, body.display_name]);
  }
  const ws = await createWorkspace(user, { name: body.name, demo: false });
  await setActiveWorkspace(ws.id);
  return json({ workspace: ws }, 201);
});
