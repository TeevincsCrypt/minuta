import { json } from "@/lib/server/http";
import { searchParam, withCtx } from "@/lib/server/route";
import { listCommitments } from "@/lib/server/queries";

export const GET = withCtx(async (ctx, req) =>
  json({
    commitments: await listCommitments(ctx.workspace.id, {
      status: searchParam(req, "status"),
      ownerId: searchParam(req, "owner"),
      projectId: searchParam(req, "project"),
      q: searchParam(req, "q"),
    }),
  }),
);
