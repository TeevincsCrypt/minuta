import { z } from "zod";
import { handler, HttpError, json, readJson } from "@/lib/server/http";
import { getSessionUser, listWorkspaces, setActiveWorkspace } from "@/lib/server/session";

export const POST = handler(async (req: Request) => {
  const { id } = await readJson(req, z.object({ id: z.string().uuid() }));
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Not signed in");
  const workspaces = await listWorkspaces(user.id);
  if (!workspaces.some((w) => w.id === id)) throw new HttpError(404, "Workspace not found");
  await setActiveWorkspace(id);
  return json({ ok: true });
});
