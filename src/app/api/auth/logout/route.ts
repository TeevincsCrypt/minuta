import { handler, json } from "@/lib/server/http";
import { endSession } from "@/lib/server/session";

export const POST = handler(async () => {
  await endSession();
  return json({ ok: true });
});
