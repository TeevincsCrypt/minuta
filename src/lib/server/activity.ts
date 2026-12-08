import "server-only";
import { query, type Tx } from "./db";

export type ActivityInput = {
  workspaceId: string;
  actor?: "user" | "ai" | "system";
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
};

export async function logActivity(a: ActivityInput, tx?: Tx) {
  const run = tx ? tx.query : query;
  await run(
    `INSERT INTO activity_logs (workspace_id, actor, action, entity_type, entity_id, summary, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [a.workspaceId, a.actor ?? "user", a.action, a.entityType, a.entityId ?? null, a.summary, JSON.stringify(a.metadata ?? {})],
  );
}
