import { handler, json } from "@/lib/server/http";
import { queryOne } from "@/lib/server/db";
import { gatewayConfigured } from "@/lib/server/ai/client";
import { transcriptionConfigured } from "@/lib/server/ai/transcribe";

/** Reports whether the Netlify primitives are wired up (no secrets are returned). */
export const GET = handler(async () => {
  let database = false;
  try {
    database = Boolean(await queryOne(`SELECT 1 AS ok FROM workspaces LIMIT 1`).then(() => true));
  } catch {
    database = false;
  }
  return json({ database, ai_gateway: gatewayConfigured(), transcription: transcriptionConfigured() });
});
