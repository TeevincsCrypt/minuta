import { handler, json } from "@/lib/server/http";
import { getCtx, listWorkspaces } from "@/lib/server/session";
import { gatewayConfigured } from "@/lib/server/ai/client";
import { transcriptionConfigured } from "@/lib/server/ai/transcribe";

export const GET = handler(async () => {
  const ctx = await getCtx();
  if (!ctx) return json({ user: null, workspace: null, workspaces: [] }, 401);
  return json({
    user: ctx.user,
    workspace: ctx.workspace,
    workspaces: await listWorkspaces(ctx.user.id),
    capabilities: { ai: gatewayConfigured(), transcription: transcriptionConfigured() },
  });
});
