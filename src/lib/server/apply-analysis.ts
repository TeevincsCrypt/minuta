import "server-only";
import { z } from "zod";
import { transaction, type Tx } from "./db";
import { logActivity } from "./activity";
import { HttpError } from "./http";
import type { MeetingAnalysisDraft } from "@/lib/types";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const name = z.string().trim().min(1).max(120);

/** What the user approved in the review screen. Excluded items are kept (include=false) so indexes stay stable. */
export const ApplySchema = z.object({
  summary: z.string().max(5000),
  meeting_type: z.string().max(60),
  project: name.nullable(),
  participants: z.array(name).max(50),
  topics: z.array(z.object({ title: z.string().max(200), detail: z.string().max(1000) })).max(20),
  unresolved_questions: z.array(z.string().max(500)).max(30),
  decisions: z
    .array(
      z.object({
        include: z.boolean(),
        title: z.string().min(1).max(300),
        explanation: z.string().max(3000),
        people: z.array(name).max(20),
        project: name.nullable(),
      }),
    )
    .max(50),
  commitments: z
    .array(
      z.object({
        include: z.boolean(),
        original_statement: z.string().min(1).max(2000),
        normalized: z.string().min(1).max(300),
        owner: name.nullable(),
        due_date: date,
        due_text: z.string().max(100).nullable(),
        project: name.nullable(),
        decision_index: z.number().int().nullable(),
        related_commitment_ref: z.string().max(10).nullable(),
      }),
    )
    .max(80),
  action_items: z
    .array(
      z.object({
        include: z.boolean(),
        title: z.string().min(1).max(300),
        description: z.string().max(2000).nullable(),
        owner: name.nullable(),
        due_date: date,
        priority: z.enum(["low", "medium", "high", "urgent"]),
        commitment_index: z.number().int().nullable(),
      }),
    )
    .max(80),
  commitment_updates: z
    .array(
      z.object({
        include: z.boolean(),
        commitment_ref: z.string().max(10),
        kind: z.enum(["fulfilled", "progress", "repeated", "deadline_changed", "blocked", "follow_up"]),
        evidence: z.string().max(2000),
        new_due_date: date,
      }),
    )
    .max(80),
});
export type ApplyInput = z.infer<typeof ApplySchema>;

const PALETTE = ["#e5484d", "#3e63dd", "#f76b15", "#8e4ec6", "#30a46c", "#0d9488", "#d6409f", "#ffb224", "#0090ff", "#46a758"];

function resolver(tx: Tx, workspaceId: string, table: "people" | "projects") {
  const cache = new Map<string, string>();
  let all: { id: string; name: string }[] | null = null;
  return async (raw: string | null): Promise<string | null> => {
    if (!raw) return null;
    const key = raw.trim().toLowerCase();
    if (!key || ["unassigned", "unknown", "none", "team", "everyone", "we"].includes(key)) return null;
    if (cache.has(key)) return cache.get(key)!;
    all ??= await tx.query<{ id: string; name: string }>(`SELECT id, name FROM ${table} WHERE workspace_id = $1`, [workspaceId]);
    let match = all.find((r) => r.name.toLowerCase() === key);
    if (!match && table === "people") {
      const byFirst = all.filter((r) => r.name.toLowerCase().split(" ")[0] === key.split(" ")[0]);
      if (byFirst.length === 1 && !key.includes(" ")) match = byFirst[0];
    }
    if (!match) {
      const color = PALETTE[all.length % PALETTE.length];
      const [row] = await tx.query<{ id: string; name: string }>(
        `INSERT INTO ${table} (workspace_id, name, color) VALUES ($1, $2, $3)
         ON CONFLICT (workspace_id, lower(name)) DO UPDATE SET name = EXCLUDED.name RETURNING id, name`,
        [workspaceId, raw.trim(), color],
      );
      all.push(row);
      match = row;
    }
    cache.set(key, match.id);
    return match.id;
  };
}

export async function applyAnalysis(args: {
  workspaceId: string;
  meetingId: string;
  input: ApplyInput;
  draft: MeetingAnalysisDraft;
}) {
  const { workspaceId, meetingId, input, draft } = args;
  return transaction(async (tx) => {
    const [meeting] = await tx.query<{ id: string; title: string; occurred_at: string; is_sample: boolean }>(
      `SELECT id, title, occurred_at, is_sample FROM meetings WHERE id = $1 AND workspace_id = $2 FOR UPDATE`,
      [meetingId, workspaceId],
    );
    if (!meeting) throw new HttpError(404, "Meeting not found");

    const person = resolver(tx, workspaceId, "people");
    const project = resolver(tx, workspaceId, "projects");
    const meetingProjectId = await project(input.project);

    // Re-analysis replaces this meeting's previously extracted records.
    await tx.query(`DELETE FROM tasks WHERE meeting_id = $1 AND workspace_id = $2`, [meetingId, workspaceId]);
    await tx.query(`DELETE FROM commitment_mentions WHERE meeting_id = $1 AND kind <> 'origin'`, [meetingId]);
    await tx.query(`DELETE FROM commitments WHERE meeting_id = $1 AND workspace_id = $2`, [meetingId, workspaceId]);
    await tx.query(`DELETE FROM decisions WHERE meeting_id = $1 AND workspace_id = $2`, [meetingId, workspaceId]);
    await tx.query(`DELETE FROM meeting_participants WHERE meeting_id = $1`, [meetingId]);

    await tx.query(
      `UPDATE meetings SET summary = $3, topics = $4, unresolved_questions = $5, meeting_type = $6, project_id = $7,
              analysis_status = 'analyzed', ai_model = $8, draft_analysis = NULL, updated_at = now(),
              source = CASE WHEN source = 'sample' THEN 'transcript' ELSE source END, is_sample = false
        WHERE id = $1 AND workspace_id = $2`,
      [meetingId, workspaceId, input.summary, JSON.stringify(input.topics), JSON.stringify(input.unresolved_questions),
        input.meeting_type || "general", meetingProjectId, draft.model],
    );

    for (const p of input.participants) {
      const id = await person(p);
      if (id) await tx.query(`INSERT INTO meeting_participants (meeting_id, person_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [meetingId, id]);
    }

    const decidedOn = new Date(meeting.occurred_at).toISOString().slice(0, 10);
    const decisionIds: (string | null)[] = [];
    for (const d of input.decisions) {
      if (!d.include) {
        decisionIds.push(null);
        continue;
      }
      const peopleIds = (await Promise.all(d.people.map(person))).filter((x): x is string => Boolean(x));
      const [row] = await tx.query<{ id: string }>(
        `INSERT INTO decisions (workspace_id, meeting_id, project_id, title, explanation, involved_person_ids, decided_on)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [workspaceId, meetingId, (await project(d.project)) ?? meetingProjectId, d.title, d.explanation, peopleIds, decidedOn],
      );
      decisionIds.push(row.id);
    }

    // Commitment refs (C1...) come from the stored draft, never from the client, and must belong to this workspace.
    const refId = async (ref: string | null) => {
      const id = ref ? draft.refs[ref]?.id : null;
      if (!id) return null;
      const [ok] = await tx.query(`SELECT 1 FROM commitments WHERE id = $1 AND workspace_id = $2`, [id, workspaceId]);
      return ok ? id : null;
    };

    const commitmentIds: (string | null)[] = [];
    let created = 0;
    for (const c of input.commitments) {
      if (!c.include) {
        commitmentIds.push(null);
        continue;
      }
      const previousId = await refId(c.related_commitment_ref);
      const [row] = await tx.query<{ id: string }>(
        `INSERT INTO commitments (workspace_id, meeting_id, project_id, decision_id, owner_person_id, previous_commitment_id,
                                  original_statement, normalized, due_date, due_text, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [workspaceId, meetingId, (await project(c.project)) ?? meetingProjectId,
          c.decision_index !== null ? decisionIds[c.decision_index] ?? null : null,
          await person(c.owner), previousId, c.original_statement, c.normalized, c.due_date, c.due_text, meeting.occurred_at],
      );
      await tx.query(`INSERT INTO commitment_mentions (commitment_id, meeting_id, kind, statement) VALUES ($1,$2,'origin',$3)`, [
        row.id, meetingId, c.original_statement,
      ]);
      if (previousId) {
        await tx.query(`INSERT INTO commitment_mentions (commitment_id, meeting_id, kind, statement) VALUES ($1,$2,'follow_up',$3)`, [
          previousId, meetingId, `Follow-on commitment: ${c.normalized}`,
        ]);
      }
      commitmentIds.push(row.id);
      created++;
    }

    let tasks = 0;
    for (const t of input.action_items) {
      if (!t.include) continue;
      await tx.query(
        `INSERT INTO tasks (workspace_id, meeting_id, commitment_id, project_id, owner_person_id, title, description, due_date, priority)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [workspaceId, meetingId, t.commitment_index !== null ? commitmentIds[t.commitment_index] ?? null : null, meetingProjectId,
          await person(t.owner), t.title, t.description, t.due_date, t.priority],
      );
      tasks++;
    }

    let updates = 0;
    for (const u of input.commitment_updates) {
      if (!u.include) continue;
      const id = await refId(u.commitment_ref);
      if (!id) continue;
      const [current] = await tx.query<{ due_date: string | null; normalized: string }>(`SELECT due_date, normalized FROM commitments WHERE id = $1`, [id]);
      await tx.query(
        `INSERT INTO commitment_mentions (commitment_id, meeting_id, kind, statement, previous_due_date, new_due_date) VALUES ($1,$2,$3,$4,$5,$6)`,
        [id, meetingId, u.kind, u.evidence, u.kind === "deadline_changed" ? current.due_date : null, u.kind === "deadline_changed" ? u.new_due_date : null],
      );
      if (u.kind === "fulfilled") {
        await tx.query(
          `UPDATE commitments SET status = 'fulfilled', completed_at = now(), updated_at = now(),
                  completion_evidence = $2 WHERE id = $1`,
          [id, `Reported in "${meeting.title}": ${u.evidence}`],
        );
        await tx.query(`UPDATE tasks SET status = 'completed', completed_at = now(), updated_at = now() WHERE commitment_id = $1 AND status <> 'completed'`, [id]);
      } else if (u.kind === "progress") {
        await tx.query(`UPDATE commitments SET status = 'in_progress', updated_at = now() WHERE id = $1 AND status = 'open'`, [id]);
      } else if (u.kind === "deadline_changed" && u.new_due_date) {
        await tx.query(`UPDATE commitments SET due_date = $2, updated_at = now() WHERE id = $1`, [id, u.new_due_date]);
      }
      await logActivity(
        { workspaceId, actor: "ai", action: `commitment.${u.kind}`, entityType: "commitment", entityId: id,
          summary: `“${current.normalized}” — ${u.kind.replace("_", " ")} recorded from "${meeting.title}" (approved by user)` },
        tx,
      );
      updates++;
    }

    await logActivity(
      { workspaceId, actor: "ai", action: "meeting.analyzed", entityType: "meeting", entityId: meetingId,
        summary: `"${meeting.title}" analysed: ${decisionIds.filter(Boolean).length} decisions, ${created} commitments, ${tasks} tasks, ${updates} follow-ups`,
        metadata: { model: draft.model } },
      tx,
    );
    return { decisions: decisionIds.filter(Boolean).length, commitments: created, tasks, updates };
  });
}
