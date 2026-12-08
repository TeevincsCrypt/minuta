import "server-only";
import { handler } from "./http";
import { requireCtx, type Ctx } from "./session";

type Params = Record<string, string>;
type RouteCtx = { params: Promise<Params> };

/** Route handler that requires a session + verified workspace membership. */
export function withCtx<P extends Params = Params>(fn: (ctx: Ctx, req: Request, params: P) => Promise<Response>) {
  return handler(async (req: Request, routeCtx: RouteCtx) => {
    const ctx = await requireCtx();
    const params = ((await routeCtx?.params) ?? {}) as P;
    return fn(ctx, req, params);
  });
}

export const searchParam = (req: Request, key: string) => new URL(req.url).searchParams.get(key) ?? undefined;
