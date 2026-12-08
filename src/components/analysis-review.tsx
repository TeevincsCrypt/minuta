"use client";
import * as React from "react";
import { ArrowRight, Check, Gavel, Handshake, History, ListChecks, Quote, Sparkles, Trash2 } from "lucide-react";
import { AINote, Badge, Button, Card, ErrorNote, Input, Select, Textarea, useToast } from "./ui";
import { api, refreshAll, useApi } from "@/lib/client";
import { cn, formatDate } from "@/lib/utils";
import type { AnalysisUpdate, MeetingAnalysisDraft, Person } from "@/lib/types";

type Inc<T> = T & { include: boolean };
type State = {
  summary: string;
  meeting_type: string;
  project: string | null;
  participants: string[];
  topics: MeetingAnalysisDraft["topics"];
  unresolved_questions: string[];
  decisions: Inc<{ title: string; explanation: string; people: string[]; project: string | null; quote: string | null }>[];
  commitments: Inc<MeetingAnalysisDraft["commitments"][number]>[];
  action_items: Inc<MeetingAnalysisDraft["action_items"][number]>[];
  commitment_updates: Inc<AnalysisUpdate>[];
};

const UPDATE_LABEL: Record<AnalysisUpdate["kind"], { label: string; tone: "good" | "warn" | "bad" | "info" | "neutral" }> = {
  fulfilled: { label: "Marked done", tone: "good" },
  progress: { label: "Progress", tone: "info" },
  repeated: { label: "Repeated", tone: "warn" },
  deadline_changed: { label: "Deadline moved", tone: "warn" },
  blocked: { label: "Blocked", tone: "bad" },
  follow_up: { label: "Follow-up", tone: "neutral" },
};

function toState(d: MeetingAnalysisDraft): State {
  return {
    summary: d.summary,
    meeting_type: d.meeting_type,
    project: d.project,
    participants: d.participants,
    topics: d.topics,
    unresolved_questions: d.unresolved_questions,
    decisions: d.decisions.map((x) => ({ ...x, include: true })),
    commitments: d.commitments.map((x) => ({ ...x, include: true })),
    action_items: d.action_items.map((x) => ({ ...x, include: true })),
    commitment_updates: d.commitment_updates.map((x) => ({ ...x, include: true })),
  };
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn(
        "mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded border transition-colors",
        on ? "border-ink bg-ink text-bg" : "border-line-strong bg-surface hover:border-ink-3",
      )}
    >
      {on && <Check className="size-3" strokeWidth={3} />}
    </button>
  );
}

function Section({ icon, title, count, children, hint }: { icon: React.ReactNode; title: string; count: number; hint?: string; children: React.ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <span className="text-ink-3 [&_svg]:size-4">{icon}</span>
        <h3 className="text-[13px] font-semibold">{title}</h3>
        <span className="text-xs tabular-nums text-ink-4">{count}</span>
        {hint && <span className="ml-auto hidden text-xs text-ink-4 sm:block">{hint}</span>}
      </div>
      {count === 0 ? <p className="px-4 py-4 text-[13px] text-ink-4">None found in this transcript.</p> : <div className="divide-y divide-line">{children}</div>}
    </Card>
  );
}

export function AnalysisReview({ meetingId, draft, onApplied, onDiscard }: { meetingId: string; draft: MeetingAnalysisDraft; onApplied: () => void; onDiscard?: () => void }) {
  const [s, setS] = React.useState<State>(() => toState(draft));
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);
  const toast = useToast();
  const { data: people } = useApi<{ people: Person[]; projects: { id: string; name: string }[] }>("/api/people");

  const patch = <K extends "decisions" | "commitments" | "action_items" | "commitment_updates">(key: K, i: number, value: Partial<State[K][number]>) =>
    setS((prev) => ({ ...prev, [key]: prev[key].map((x, j) => (j === i ? { ...x, ...value } : x)) }));

  const included = s.decisions.filter((x) => x.include).length + s.commitments.filter((x) => x.include).length + s.action_items.filter((x) => x.include).length + s.commitment_updates.filter((x) => x.include).length;

  const apply = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload = {
        summary: s.summary,
        meeting_type: s.meeting_type,
        project: s.project || null,
        participants: s.participants,
        topics: s.topics,
        unresolved_questions: s.unresolved_questions,
        decisions: s.decisions.map(({ include, title, explanation, people, project }) => ({ include, title, explanation, people, project })),
        commitments: s.commitments.map((c) => ({ ...c, owner: c.owner || null, due_date: c.due_date || null, project: c.project || null })),
        action_items: s.action_items.map((a) => ({ ...a, owner: a.owner || null, due_date: a.due_date || null })),
        commitment_updates: s.commitment_updates.map((u) => ({ ...u, new_due_date: u.new_due_date || null })),
      };
      const res = await api<{ result: { decisions: number; commitments: number; tasks: number; updates: number } }>(`/api/meetings/${meetingId}/apply`, { method: "POST", json: payload });
      const r = res.result;
      toast(`Saved ${r.decisions} decisions, ${r.commitments} commitments, ${r.tasks} tasks and ${r.updates} follow-ups`);
      await refreshAll();
      onApplied();
    } catch (e) {
      setError(e);
    } finally {
      setSaving(false);
    }
  };

  const listId = `people-${meetingId}`;
  const projectListId = `projects-${meetingId}`;

  return (
    <div className="space-y-4">
      <datalist id={listId}>{people?.people.map((p) => <option key={p.id} value={p.name} />)}</datalist>
      <datalist id={projectListId}>{people?.projects.map((p) => <option key={p.id} value={p.name} />)}</datalist>

      <Card className="border-accent-line/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-start gap-3">
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-ink">
            <Sparkles className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold">Review the AI analysis</h2>
            <p className="text-[13px] text-ink-3">
              Nothing is saved until you apply it. Uncheck anything that is wrong and edit names, wording or dates. Generated {formatDate(draft.generated_at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} via Netlify AI Gateway ({draft.model}).
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_220px]">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-3">Summary</label>
            <Textarea rows={4} value={s.summary} onChange={(e) => setS({ ...s, summary: e.target.value })} />
          </div>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-3">Project</label>
              <Input list={projectListId} value={s.project ?? ""} onChange={(e) => setS({ ...s, project: e.target.value || null })} placeholder="No project" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-3">Participants</label>
              <div className="flex flex-wrap gap-1">
                {s.participants.map((p) => (
                  <span key={p} className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-1.5 py-0.5 text-xs">
                    {p}
                    <button aria-label={`Remove ${p}`} className="text-ink-4 hover:text-bad" onClick={() => setS({ ...s, participants: s.participants.filter((x) => x !== p) })}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {s.commitment_updates.length > 0 && (
        <Section icon={<History />} title="Updates to earlier commitments" count={s.commitment_updates.length} hint="Linked to promises from previous meetings">
          {s.commitment_updates.map((u, i) => {
            const ref = draft.refs[u.commitment_ref];
            const meta = UPDATE_LABEL[u.kind];
            return (
              <div key={i} className={cn("flex gap-3 px-4 py-3", !u.include && "opacity-50")}>
                <Toggle on={u.include} onChange={(v) => patch("commitment_updates", i, { include: v })} label="Include update" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <span className="text-[13px] font-medium">{ref?.normalized ?? u.commitment_ref}</span>
                    {ref?.owner && <span className="text-xs text-ink-4">· {ref.owner}</span>}
                  </div>
                  <p className="flex gap-1.5 text-xs italic leading-relaxed text-ink-3">
                    <Quote className="mt-0.5 size-3 shrink-0" />
                    {u.evidence}
                  </p>
                  {u.kind === "deadline_changed" && (
                    <div className="flex items-center gap-2 text-xs text-ink-3">
                      <span className="tabular-nums line-through">{ref?.due_date ? formatDate(ref.due_date) : "no date"}</span>
                      <ArrowRight className="size-3" />
                      <Input type="date" value={u.new_due_date ?? ""} onChange={(e) => patch("commitment_updates", i, { new_due_date: e.target.value || null })} className="h-7 w-40 text-xs" />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </Section>
      )}

      <Section icon={<Gavel />} title="Decisions" count={s.decisions.length}>
        {s.decisions.map((d, i) => (
          <div key={i} className={cn("flex gap-3 px-4 py-3", !d.include && "opacity-50")}>
            <Toggle on={d.include} onChange={(v) => patch("decisions", i, { include: v })} label="Include decision" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Input value={d.title} onChange={(e) => patch("decisions", i, { title: e.target.value })} className="h-8 font-medium" />
              <Textarea rows={2} value={d.explanation} onChange={(e) => patch("decisions", i, { explanation: e.target.value })} className="text-xs" />
              {d.quote && (
                <p className="flex gap-1.5 text-xs italic text-ink-4">
                  <Quote className="mt-0.5 size-3 shrink-0" />
                  {d.quote}
                </p>
              )}
            </div>
          </div>
        ))}
      </Section>

      <Section icon={<Handshake />} title="New commitments" count={s.commitments.length} hint="Promises someone made in this meeting">
        {s.commitments.map((c, i) => {
          const rel = c.related_commitment_ref ? draft.refs[c.related_commitment_ref] : null;
          return (
            <div key={i} className={cn("flex gap-3 px-4 py-3", !c.include && "opacity-50")}>
              <Toggle on={c.include} onChange={(v) => patch("commitments", i, { include: v })} label="Include commitment" />
              <div className="min-w-0 flex-1 space-y-2">
                <Input value={c.normalized} onChange={(e) => patch("commitments", i, { normalized: e.target.value })} className="h-8 font-medium" />
                <p className="flex gap-1.5 text-xs italic leading-relaxed text-ink-3">
                  <Quote className="mt-0.5 size-3 shrink-0" />“{c.original_statement}”
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input list={listId} value={c.owner ?? ""} onChange={(e) => patch("commitments", i, { owner: e.target.value || null })} placeholder="Owner (unassigned)" className="h-8 text-xs" aria-label="Owner" />
                  <Input type="date" value={c.due_date ?? ""} onChange={(e) => patch("commitments", i, { due_date: e.target.value || null })} className="h-8 text-xs" aria-label="Deadline" />
                  <Input list={projectListId} value={c.project ?? ""} onChange={(e) => patch("commitments", i, { project: e.target.value || null })} placeholder="Project" className="h-8 text-xs" aria-label="Project" />
                </div>
                {(c.due_text || rel) && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-4">
                    {c.due_text && <span>Said: “{c.due_text}”</span>}
                    {rel && <span>Builds on: {rel.normalized}</span>}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </Section>

      <Section icon={<ListChecks />} title="Action items" count={s.action_items.length} hint="Become tasks">
        {s.action_items.map((a, i) => (
          <div key={i} className={cn("flex gap-3 px-4 py-3", !a.include && "opacity-50")}>
            <Toggle on={a.include} onChange={(v) => patch("action_items", i, { include: v })} label="Include task" />
            <div className="min-w-0 flex-1 space-y-2">
              <Input value={a.title} onChange={(e) => patch("action_items", i, { title: e.target.value })} className="h-8" />
              <div className="grid gap-2 sm:grid-cols-3">
                <Input list={listId} value={a.owner ?? ""} onChange={(e) => patch("action_items", i, { owner: e.target.value || null })} placeholder="Owner (unassigned)" className="h-8 text-xs" aria-label="Owner" />
                <Input type="date" value={a.due_date ?? ""} onChange={(e) => patch("action_items", i, { due_date: e.target.value || null })} className="h-8 text-xs" aria-label="Due date" />
                <Select value={a.priority} onChange={(e) => patch("action_items", i, { priority: e.target.value as typeof a.priority })} className="h-8 text-xs" aria-label="Priority">
                  {["low", "medium", "high", "urgent"].map((p) => (
                    <option key={p} value={p}>
                      {p[0].toUpperCase() + p.slice(1)} priority
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>
        ))}
      </Section>

      {(s.unresolved_questions.length > 0 || s.topics.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {s.topics.length > 0 && (
            <Card className="p-4">
              <h3 className="mb-2 text-[13px] font-semibold">Topics</h3>
              <ul className="space-y-2 text-[13px]">
                {s.topics.map((t, i) => (
                  <li key={i}>
                    <span className="font-medium">{t.title}</span>
                    <span className="text-ink-3"> — {t.detail}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {s.unresolved_questions.length > 0 && (
            <Card className="p-4">
              <h3 className="mb-2 text-[13px] font-semibold">Unresolved questions</h3>
              <ul className="space-y-1.5 text-[13px]">
                {s.unresolved_questions.map((q, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-info" />
                    <span className="flex-1">{q}</span>
                    <button aria-label="Remove question" className="text-ink-4 hover:text-bad" onClick={() => setS({ ...s, unresolved_questions: s.unresolved_questions.filter((_, j) => j !== i) })}>
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      {error ? <ErrorNote error={error} /> : null}
      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface/95 p-3 shadow-pop backdrop-blur">
        <AINote className="flex-1">AI suggestions can be wrong. You are approving {included} item{included === 1 ? "" : "s"}.</AINote>
        {onDiscard && (
          <Button variant="ghost" onClick={onDiscard} disabled={saving}>
            Discard analysis
          </Button>
        )}
        <Button variant="primary" onClick={apply} loading={saving}>
          <Check /> Apply to workspace
        </Button>
      </div>
    </div>
  );
}
