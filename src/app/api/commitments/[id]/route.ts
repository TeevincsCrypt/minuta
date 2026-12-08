import { z } from "zod";
import { assertUuid, HttpError, json, readJson } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { getCommitment } from "@/lib/server/queries";
import { query, queryOne } from "@/lib/server/db";
import { logActivity } from "@/lib/server/activity";

export const GET = withCtx<{ id: string }>(async (ctx, _req, { id }) => {
  assertUuid(id);
  const commitment = await getCommitment(ctx.workspace.id, id);
  if (!commitment) throw new HttpError(404, "Commitment not found");
  return json({ commitment });
});

const PatchSchema = z.object({
  status: z.enum(["open", "in_progress", "fulfilled", "abandoned"]).optional(),
  completion_evidence: z.string().trim().max(2000).nullable().optional(),
  owner_person_id: z.string().uuid().nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  normalized: z.string().trim().min(1).max(300).optional(),
});

const LABEL: Record<string, string> = { open: "reopened", in_progress: "marked in progress", fulfilled: "marked fulfilled", abandoned: "marked abandoned" };

/** Manual status management. Completion is recorded as reported by the user — MINUTA does not verify it independently. */
export const PATCH = withCtx<{ id: string }>(async (ctx, req, { id }) => {
  assertUuid(id);
  const body = await readJson(req, PatchSchema);
  const before = await queryOne<{ status: string; due_date: string | null; normalized: string; owner_person_id: string | null }>(
    `SELECT status, due_date, normalized, owner_person_id FROM commitments WHERE id = $1 AND workspace_id = $2`,
    [id, ctx.workspace.id],
  );
  if (!before) throw new HttpError(404, "Commitment not found");
  if (body.owner_person_id) {
    const owner = await queryOne(`SELECT 1 FROM people WHERE id = $1 AND workspace_id = $2`, [body.owner_person_id, ctx.workspace.id]);
    if (!owner) throw new HttpError(400, "Unknown owner");
  }
  const sets: string[] = ["updated_at = now()"];
  const params: unknown[] = [id, ctx.workspace.id];
  const set = (col: string, value: unknown) => {
    params.push(value);
    sets.push(`${col} = $${params.length}`);
  };
  if (body.status) {
    set("status", body.status);
    sets.push(body.status === "fulfilled" ? "completed_at = COALESCE(completed_at, now())" : "completed_at = NULL");
  }
  if (body.completion_evidence !== undefined) set("completion_evidence", body.completion_evidence);
  if (body.owner_person_id !== undefined) set("owner_person_id", body.owner_person_id);
  if (body.due_date !== undefined) set("due_date", body.due_date);
  if (body.normalized) set("normalized", body.normalized);
  await query(`UPDATE commitments SET ${sets.join(", ")} WHERE id = $1 AND workspace_id = $2`, params);

  const log = (action: string, summary: string) =>
    logActivity({ workspaceId: ctx.workspace.id, action, entityType: "commitment", entityId: id, summary });
  if (body.status && body.status !== before.status) await log(`commitment.${body.status}`, `“${before.normalized}” ${LABEL[body.status]}`);
  if (body.due_date !== undefined && body.due_date !== before.due_date)
    await log("commitment.deadline_changed", `“${before.normalized}” deadline changed from ${before.due_date ?? "none"} to ${body.due_date ?? "none"}`);
  if (body.owner_person_id !== undefined && body.owner_person_id !== before.owner_person_id)
    await log("commitment.reassigned", `“${before.normalized}” reassigned`);
  return json({ commitment: await getCommitment(ctx.workspace.id, id) });
});
