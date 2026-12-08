import { json, HttpError } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { query } from "@/lib/server/db";
import { createWorkspace } from "@/lib/server/workspaces";
import { setActiveWorkspace } from "@/lib/server/session";

/** Replace the current demo workspace with a fresh copy of the sample data. */
export const POST = withCtx(async (ctx) => {
  if (!ctx.workspace.is_demo) throw new HttpError(400, "Only demo workspaces can be reset");
  const ws = await createWorkspace(ctx.user, { name: "Acme Studio (Demo)", demo: true });
  await query(`DELETE FROM workspaces WHERE id = $1`, [ctx.workspace.id]);
  await setActiveWorkspace(ws.id);
  return json({ workspace: ws });
});
