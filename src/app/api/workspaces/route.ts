import { z } from "zod";
import { handler, json, readJson } from "@/lib/server/http";
import { getCtx, getSessionUser, listWorkspaces, requireAccount, setActiveWorkspace } from "@/lib/server/session";
import { createWorkspace } from "@/lib/server/workspaces";

export const GET = handler(async () => {
  const user = await getSessionUser();
  if (!user) return json({ user: null, workspaces: [], current: null });
  const ctx = await getCtx();
  return json({ user, workspaces: await listWorkspaces(user.id), current: ctx?.workspace ?? null });
});

const CreateSchema = z.object({ name: z.string().trim().min(1).max(80) });

/** Creates another workspace for a signed-in account. (The demo is open to everyone; your own workspaces need an account.) */
export const POST = handler(async (req: Request) => {
  const body = await readJson(req, CreateSchema);
  const user = await requireAccount();
  const ws = await createWorkspace(user, { name: body.name, demo: false });
  await setActiveWorkspace(ws.id);
  return json({ workspace: ws }, 201);
});
