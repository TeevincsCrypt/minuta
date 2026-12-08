import { json } from "@/lib/server/http";
import { searchParam, withCtx } from "@/lib/server/route";
import { buildGraph } from "@/lib/server/graph";

export const GET = withCtx(async (ctx, req) =>
  json(await buildGraph(ctx.workspace.id, { projectId: searchParam(req, "project") ?? null, includeDone: searchParam(req, "done") === "1" })),
);
