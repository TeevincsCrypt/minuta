import { json } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { getDashboard } from "@/lib/server/dashboard";

export const GET = withCtx(async (ctx) => json(await getDashboard(ctx)));
