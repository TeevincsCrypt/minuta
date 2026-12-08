import { handler, json } from "@/lib/server/http";
import { getOrCreateSessionUser, setActiveWorkspace } from "@/lib/server/session";
import { createWorkspace } from "@/lib/server/workspaces";

/** Creates a private copy of the "Acme Studio" sample workspace for this visitor (no sign-up needed). */
export const POST = handler(async () => {
  const user = await getOrCreateSessionUser();
  const ws = await createWorkspace(user, { name: "Acme Studio (Demo)", demo: true });
  await setActiveWorkspace(ws.id);
  return json({ workspace: ws });
});
