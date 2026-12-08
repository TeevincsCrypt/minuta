import "server-only";
import { query, transaction } from "./db";
import { seedDemoWorkspace } from "./demo-seed";
import { logActivity } from "./activity";
import type { SessionUser } from "./session";

export async function createWorkspace(user: SessionUser, opts: { name: string; demo: boolean }) {
  // Housekeeping: demo copies nobody has opened for 30 days are removed (cascade deletes their records).
  void query(`DELETE FROM workspaces WHERE is_demo AND last_active_at < now() - interval '30 days'`).catch(() => {});

  return transaction(async (tx) => {
    const [ws] = await tx.query<{ id: string; name: string }>(
      `INSERT INTO workspaces (name, is_demo, created_by) VALUES ($1, $2, $3) RETURNING id, name`,
      [opts.name, opts.demo, user.id],
    );
    await tx.query(`INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'owner')`, [ws.id, user.id]);
    if (opts.demo) {
      await seedDemoWorkspace(tx, ws.id);
    }
    await logActivity(
      {
        workspaceId: ws.id,
        actor: "system",
        action: "workspace.created",
        entityType: "workspace",
        entityId: ws.id,
        summary: opts.demo ? "Demo workspace created with sample data" : `Workspace "${opts.name}" created`,
      },
      tx,
    );
    return ws;
  });
}
