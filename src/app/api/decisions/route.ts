import { json } from "@/lib/server/http";
import { searchParam, withCtx } from "@/lib/server/route";
import { listDecisions } from "@/lib/server/queries";

export const GET = withCtx(async (ctx, req) =>
  json({
    decisions: await listDecisions(ctx.workspace.id, {
      q: searchParam(req, "q"),
      projectId: searchParam(req, "project"),
      status: searchParam(req, "status"),
    }),
  }),
);
