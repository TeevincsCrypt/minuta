"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, CheckCircle2, CircleDashed, CircleSlash, FileText, Gavel, History, Link2, RotateCcw, Trash2, User } from "lucide-react";
import {
  AINote,
  Avatar,
  Badge,
  Button,
  CommitmentStatusBadge,
  DueLabel,
  ErrorNote,
  Input,
  Label,
  PriorityMark,
  ProjectTag,
  Select,
  Sheet,
  Skeleton,
  TaskStatusBadge,
  Textarea,
  useToast,
} from "./ui";
import { api, refreshAll, useApi } from "@/lib/client";
import { cn, formatDate } from "@/lib/utils";
import type { Commitment, Decision, Mention, Person, Task } from "@/lib/types";

type Kind = "commitment" | "task" | "decision";
type Target = { kind: Kind; id: string } | null;

const InspectorContext = React.createContext<{ open: (kind: Kind, id: string) => void }>({ open: () => {} });
export const useInspector = () => React.useContext(InspectorContext);

export function InspectorProvider({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = React.useState<Target>(null);
  const value = React.useMemo(() => ({ open: (kind: Kind, id: string) => setTarget({ kind, id }) }), []);
  return (
    <InspectorContext.Provider value={value}>
      {children}
      <Sheet
        open={Boolean(target)}
        onOpenChange={(o) => !o && setTarget(null)}
        title={target ? { commitment: "Commitment", task: "Task", decision: "Decision" }[target.kind] : ""}
        width={560}
      >
        {target?.kind === "commitment" && <CommitmentDetail id={target.id} />}
        {target?.kind === "task" && <TaskDetail id={target.id} onDeleted={() => setTarget(null)} />}
        {target?.kind === "decision" && <DecisionDetail id={target.id} onOpen={(k, id) => setTarget({ kind: k, id })} />}
      </Sheet>
    </InspectorContext.Provider>
  );
}

function usePeople() {
  return useApi<{ people: Person[]; projects: { id: string; name: string }[] }>("/api/people");
}

// ---------------------------------------------------------------------------------------------

const MENTION_LABEL: Record<Mention["kind"], string> = {
  origin: "Committed",
  follow_up: "Followed up",
  repeated: "Promised again",
  progress: "Progress reported",
  deadline_changed: "Deadline moved",
  fulfilled: "Reported done",
  blocked: "Reported blocked",
};

function CommitmentDetail({ id }: { id: string }) {
  const { data, error, mutate } = useApi<{ commitment: Commitment }>(`/api/commitments/${id}`);
  const { data: people } = usePeople();
  const toast = useToast();
  const [evidence, setEvidence] = React.useState("");
  const [busy, setBusy] = React.useState<string | null>(null);
  const c = data?.commitment;

  const patch = async (body: Record<string, unknown>, label: string) => {
    setBusy(label);
    try {
      await api(`/api/commitments/${id}`, { method: "PATCH", json: body });
      await mutate();
      refreshAll();
      toast(label);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Update failed", "error");
    } finally {
      setBusy(null);
    }
  };

  if (error) return <ErrorNote error={error} className="m-5" />;
  if (!c) return <DetailSkeleton />;
  const done = c.status === "fulfilled" || c.status === "abandoned";

  return (
    <div className="space-y-6 p-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <CommitmentStatusBadge status={c.effective_status} />
          {c.missed_deadlines > 0 && <Badge tone="warn">Deadline missed {c.missed_deadlines}×</Badge>}
          {c.previous && <Badge tone="outline">Builds on earlier commitment</Badge>}
        </div>
        <h2 className="mt-3 text-lg font-semibold leading-snug">{c.normalized}</h2>
        <blockquote className="mt-3 border-l-2 border-accent-line pl-3 text-[13.5px] leading-relaxed text-ink-2">
          <span className="mark">“{c.original_statement}”</span>
          <footer className="mt-1.5 text-xs text-ink-4">
            {c.owner?.name ?? "Unattributed"} in{" "}
            <Link href={`/app/meetings/${c.meeting.id}`} className="font-medium text-ink-2 underline-offset-2 hover:underline">
              {c.meeting.title}
            </Link>{" "}
            · {formatDate(c.meeting.occurred_at, { weekday: "short", month: "short", day: "numeric" })}
          </footer>
        </blockquote>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Owner</Label>
          <Select
            className="w-full"
            value={c.owner?.id ?? ""}
            onChange={(e) => patch({ owner_person_id: e.target.value || null }, "Owner updated")}
            disabled={Boolean(busy)}
          >
            <option value="">Unassigned</option>
            {people?.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label hint={c.due_text ? `said “${c.due_text}”` : undefined}>Deadline</Label>
          <Input
            type="date"
            defaultValue={c.due_date ?? ""}
            key={c.due_date ?? "none"}
            onBlur={(e) => e.target.value !== (c.due_date ?? "") && patch({ due_date: e.target.value || null }, "Deadline updated")}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
        <DueLabel date={c.due_date} done={done} />
        {c.project && <ProjectTag project={c.project} />}
        {c.decision && (
          <span className="inline-flex items-center gap-1">
            <Gavel className="size-3" /> {c.decision.title}
          </span>
        )}
      </div>

      {/* Status management */}
      <div className="rounded-lg border border-line bg-bg p-4">
        <div className="mb-3 text-xs font-medium text-ink-2">Update status</div>
        {!done ? (
          <div className="space-y-3">
            <Textarea
              rows={2}
              placeholder="Completion evidence (optional) — e.g. “Shared in #design on Tuesday”"
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                loading={busy === "Marked fulfilled"}
                onClick={() => patch({ status: "fulfilled", completion_evidence: evidence.trim() || "Marked complete manually." }, "Marked fulfilled")}
              >
                <CheckCircle2 /> Mark fulfilled
              </Button>
              {c.status !== "in_progress" && (
                <Button size="sm" loading={busy === "Marked in progress"} onClick={() => patch({ status: "in_progress" }, "Marked in progress")}>
                  <CircleDashed /> In progress
                </Button>
              )}
              <Button variant="ghost" size="sm" loading={busy === "Marked abandoned"} onClick={() => patch({ status: "abandoned" }, "Marked abandoned")}>
                <CircleSlash /> Abandon
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {c.completion_evidence && (
              <p className="text-[13px] text-ink-2">
                <span className="font-medium text-ink">Evidence recorded:</span> {c.completion_evidence}
              </p>
            )}
            <p className="text-[11px] text-ink-4">Recorded as reported by your team; MINUTA does not independently verify completion.</p>
            <Button size="sm" loading={busy === "Reopened"} onClick={() => patch({ status: "open" }, "Reopened")}>
              <RotateCcw /> Reopen
            </Button>
          </div>
        )}
      </div>

      {/* Cross-meeting history */}
      <section>
        <h3 className="mb-3 flex items-center gap-2 text-xs font-medium text-ink-2">
          <History className="size-3.5" /> History across meetings
        </h3>
        <ol className="relative space-y-4 border-l border-line pl-4">
          {c.mentions?.map((m) => (
            <li key={m.id} className="relative">
              <span
                className={cn(
                  "absolute -left-[21px] top-1 size-2.5 rounded-full ring-4 ring-surface",
                  m.kind === "fulfilled" ? "bg-good" : m.kind === "deadline_changed" || m.kind === "blocked" ? "bg-warn" : m.kind === "origin" ? "bg-accent-line" : "bg-ink-4",
                )}
              />
              <div className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
                <span className="font-medium">{MENTION_LABEL[m.kind]}</span>
                <Link href={`/app/meetings/${m.meeting.id}`} className="text-xs text-ink-3 hover:text-ink hover:underline">
                  {m.meeting.title} · {formatDate(m.meeting.occurred_at)}
                </Link>
              </div>
              {m.kind === "deadline_changed" && (
                <div className="mt-0.5 text-xs text-warn">
                  {formatDate(m.previous_due_date)} → {formatDate(m.new_due_date)}
                </div>
              )}
              {m.statement && m.kind !== "origin" && <p className="mt-1 text-[12.5px] leading-relaxed text-ink-3">“{m.statement}”</p>}
            </li>
          ))}
          {c.effective_status === "overdue" && (
            <li className="relative">
              <span className="absolute -left-[21px] top-1 size-2.5 rounded-full bg-bad ring-4 ring-surface" />
              <div className="text-[13px] font-medium text-bad">Deadline passed with no completion recorded</div>
              <div className="text-xs text-ink-3">Was due {formatDate(c.due_date)}</div>
            </li>
          )}
        </ol>
      </section>

      {(c.related?.length ?? 0) > 0 && (
        <section>
          <h3 className="mb-2 flex items-center gap-2 text-xs font-medium text-ink-2">
            <Link2 className="size-3.5" /> Related commitments
          </h3>
          <div className="space-y-1.5">
            {c.related!.map((r) => (
              <RelatedCommitment key={r.id} r={r} />
            ))}
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-2 flex items-center gap-2 text-xs font-medium text-ink-2">
          <FileText className="size-3.5" /> Tasks
        </h3>
        {c.tasks?.length ? (
          <div className="divide-y divide-line rounded-lg border border-line">
            {c.tasks.map((t) => (
              <div key={t.id} className="flex items-center gap-2 px-3 py-2 text-[13px]">
                <PriorityMark priority={t.priority} />
                <span className="min-w-0 flex-1 truncate">{t.title}</span>
                <TaskStatusBadge status={t.status} overdue={t.is_overdue} />
              </div>
            ))}
          </div>
        ) : (
          <AddTaskInline commitment={c} onAdded={() => mutate()} />
        )}
      </section>
      <AINote>Extracted by AI from the meeting transcript and confirmed by a person before it was saved.</AINote>
    </div>
  );
}

function RelatedCommitment({ r }: { r: NonNullable<Commitment["related"]>[number] }) {
  const inspector = useInspector();
  return (
    <button onClick={() => inspector.open("commitment", r.id)} className="flex w-full items-center gap-2 rounded-lg border border-line px-3 py-2 text-left text-[13px] hover:bg-surface-2">
      <span className="text-xs text-ink-4">{r.relation}</span>
      <span className="min-w-0 flex-1 truncate">{r.normalized}</span>
      <CommitmentStatusBadge status={r.effective_status} />
    </button>
  );
}

function AddTaskInline({ commitment, onAdded }: { commitment: Commitment; onAdded: () => void }) {
  const [busy, setBusy] = React.useState(false);
  const toast = useToast();
  return (
    <Button
      size="sm"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await api("/api/tasks", {
            method: "POST",
            json: {
              title: commitment.normalized,
              commitment_id: commitment.id,
              owner_person_id: commitment.owner?.id ?? null,
              project_id: commitment.project?.id ?? null,
              due_date: commitment.due_date,
              priority: "medium",
            },
          });
          onAdded();
          refreshAll();
          toast("Task created");
        } finally {
          setBusy(false);
        }
      }}
    >
      Create task from commitment
    </Button>
  );
}

// ---------------------------------------------------------------------------------------------

function TaskDetail({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const { data, mutate } = useApi<{ tasks: Task[] }>("/api/tasks");
  const { data: people } = usePeople();
  const toast = useToast();
  const inspector = useInspector();
  const t = data?.tasks.find((x) => x.id === id);
  const patch = async (body: Record<string, unknown>, label: string) => {
    try {
      await api(`/api/tasks/${id}`, { method: "PATCH", json: body });
      await mutate();
      refreshAll();
      toast(label);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Update failed", "error");
    }
  };
  if (!data) return <DetailSkeleton />;
  if (!t) return <p className="p-5 text-[13px] text-ink-3">This task no longer exists.</p>;
  return (
    <div className="space-y-5 p-5">
      <div className="flex items-center gap-2">
        <TaskStatusBadge status={t.status} overdue={t.is_overdue} />
        <ProjectTag project={t.project} />
      </div>
      <div>
        <Label>Title</Label>
        <Input defaultValue={t.title} key={t.title} onBlur={(e) => e.target.value.trim() && e.target.value !== t.title && patch({ title: e.target.value.trim() }, "Task renamed")} />
      </div>
      <div>
        <Label>Description</Label>
        <Textarea rows={3} defaultValue={t.description ?? ""} onBlur={(e) => e.target.value !== (t.description ?? "") && patch({ description: e.target.value || null }, "Description saved")} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Status</Label>
          <Select className="w-full" value={t.status} onChange={(e) => patch({ status: e.target.value }, "Status updated")}>
            <option value="not_started">Not started</option>
            <option value="in_progress">In progress</option>
            <option value="blocked">Blocked</option>
            <option value="completed">Completed</option>
          </Select>
        </div>
        <div>
          <Label>Priority</Label>
          <Select className="w-full" value={t.priority} onChange={(e) => patch({ priority: e.target.value }, "Priority updated")}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </Select>
        </div>
        <div>
          <Label>Owner</Label>
          <Select className="w-full" value={t.owner?.id ?? ""} onChange={(e) => patch({ owner_person_id: e.target.value || null }, "Task reassigned")}>
            <option value="">Unassigned</option>
            {people?.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Deadline</Label>
          <Input type="date" defaultValue={t.due_date ?? ""} key={t.due_date ?? "none"} onBlur={(e) => e.target.value !== (t.due_date ?? "") && patch({ due_date: e.target.value || null }, "Deadline updated")} />
        </div>
      </div>
      <div className="space-y-2 rounded-lg border border-line bg-bg p-3 text-[13px]">
        {t.commitment && (
          <button className="flex w-full items-center gap-2 text-left hover:underline" onClick={() => inspector.open("commitment", t.commitment!.id)}>
            <Link2 className="size-3.5 text-ink-4" /> Delivers: {t.commitment.normalized}
          </button>
        )}
        {t.meeting && (
          <Link href={`/app/meetings/${t.meeting.id}`} className="flex items-center gap-2 hover:underline">
            <CalendarDays className="size-3.5 text-ink-4" /> From: {t.meeting.title}
          </Link>
        )}
        {!t.commitment && !t.meeting && <span className="text-ink-3">Created manually</span>}
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="text-bad"
        onClick={async () => {
          if (!confirm("Delete this task?")) return;
          await api(`/api/tasks/${id}`, { method: "DELETE" });
          refreshAll();
          toast("Task deleted");
          onDeleted();
        }}
      >
        <Trash2 /> Delete task
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

function DecisionDetail({ id, onOpen }: { id: string; onOpen: (k: Kind, id: string) => void }) {
  const { data: list, mutate } = useApi<{ decisions: Decision[] }>("/api/decisions");
  const { data } = useApi<{ commitments: Commitment[] }>(`/api/decisions/${id}`);
  const toast = useToast();
  const d = list?.decisions.find((x) => x.id === id);
  if (!list) return <DetailSkeleton />;
  if (!d) return <p className="p-5 text-[13px] text-ink-3">This decision no longer exists.</p>;
  return (
    <div className="space-y-5 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={d.status === "active" ? "good" : d.status === "reversed" ? "bad" : "neutral"}>{d.status}</Badge>
        <ProjectTag project={d.project} />
      </div>
      <div>
        <h2 className="text-lg font-semibold leading-snug">{d.title}</h2>
        {d.explanation && <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">{d.explanation}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-[13px]">
        <Link href={`/app/meetings/${d.meeting.id}`} className="inline-flex items-center gap-1.5 font-medium hover:underline">
          <CalendarDays className="size-3.5 text-ink-4" /> {d.meeting.title} <ArrowUpRight className="size-3 text-ink-4" />
        </Link>
        <span className="text-ink-3">Decided {formatDate(d.decided_on, { weekday: "short", month: "short", day: "numeric" })}</span>
      </div>
      {d.people.length > 0 && (
        <div>
          <Label>People involved</Label>
          <div className="flex flex-wrap gap-2">
            {d.people.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1.5 rounded-full border border-line py-0.5 pl-0.5 pr-2 text-xs">
                <Avatar name={p.name} color={p.color} size={18} /> {p.name}
              </span>
            ))}
          </div>
        </div>
      )}
      <div>
        <Label>Status</Label>
        <Select
          value={d.status}
          onChange={async (e) => {
            await api(`/api/decisions/${id}`, { method: "PATCH", json: { status: e.target.value } });
            await mutate();
            toast("Decision updated");
          }}
        >
          <option value="active">Active</option>
          <option value="revisited">Revisited</option>
          <option value="superseded">Superseded</option>
          <option value="reversed">Reversed</option>
        </Select>
      </div>
      <section>
        <h3 className="mb-2 flex items-center gap-2 text-xs font-medium text-ink-2">
          <User className="size-3.5" /> Commitments implementing this decision
        </h3>
        {!data ? (
          <Skeleton className="h-10" />
        ) : data.commitments.length === 0 ? (
          <p className="text-[13px] text-ink-3">No commitments are linked to this decision yet.</p>
        ) : (
          <div className="space-y-1.5">
            {data.commitments.map((c) => (
              <button key={c.id} onClick={() => onOpen("commitment", c.id)} className="flex w-full items-center gap-2 rounded-lg border border-line px-3 py-2 text-left text-[13px] hover:bg-surface-2">
                {c.owner && <Avatar name={c.owner.name} color={c.owner.color} />}
                <span className="min-w-0 flex-1 truncate">{c.normalized}</span>
                <CommitmentStatusBadge status={c.effective_status} />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-4 p-5">
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-6 w-3/4" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}
