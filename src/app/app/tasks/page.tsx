"use client";
import * as React from "react";
import { ListChecks, Plus } from "lucide-react";
import { Avatar, Button, Card, DueLabel, EmptyState, ErrorNote, Input, PageHeader, PriorityMark, ProjectTag, Segmented, Select, Skeleton, useToast } from "@/components/ui";
import { useInspector } from "@/components/inspector";
import { api, refreshAll, useApi } from "@/lib/client";
import { cn } from "@/lib/utils";
import type { Person, Project, Task, TaskStatus } from "@/lib/types";

type Filter = "open" | "not_started" | "in_progress" | "blocked" | "overdue" | "completed" | "all";

const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: "not_started", label: "Not started" },
  { value: "in_progress", label: "In progress" },
  { value: "blocked", label: "Blocked" },
  { value: "completed", label: "Completed" },
];

const MATCH: Record<Filter, (t: Task) => boolean> = {
  open: (t) => t.status !== "completed",
  not_started: (t) => t.status === "not_started",
  in_progress: (t) => t.status === "in_progress",
  blocked: (t) => t.status === "blocked",
  overdue: (t) => t.is_overdue,
  completed: (t) => t.status === "completed",
  all: () => true,
};

export default function TasksPage() {
  const inspector = useInspector();
  const toast = useToast();
  const [filter, setFilter] = React.useState<Filter>("open");
  const [owner, setOwner] = React.useState("");
  const { data, error, mutate } = useApi<{ tasks: Task[] }>(`/api/tasks${owner ? `?owner=${owner}` : ""}`);
  const { data: dir } = useApi<{ people: Person[]; projects: Project[] }>("/api/people");
  const [adding, setAdding] = React.useState(false);

  const setStatus = async (t: Task, status: TaskStatus) => {
    mutate((d) => d && { tasks: d.tasks.map((x) => (x.id === t.id ? { ...x, status, is_overdue: status === "completed" ? false : x.is_overdue } : x)) }, false);
    try {
      await api(`/api/tasks/${t.id}`, { method: "PATCH", json: { status } });
      toast(`“${t.title}” → ${STATUS_OPTIONS.find((s) => s.value === status)?.label}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Update failed", "error");
    } finally {
      refreshAll();
    }
  };

  const all = data?.tasks ?? [];
  const rows = all.filter(MATCH[filter]);
  const count = (f: Filter) => all.filter(MATCH[f]).length;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Tasks"
        description="Action items from meetings and commitments. Change a status right from the list."
        actions={
          <Button variant="primary" onClick={() => setAdding((v) => !v)}>
            <Plus /> New task
          </Button>
        }
      />
      {adding && dir && <NewTask people={dir.people} projects={dir.projects} onDone={() => setAdding(false)} />}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="scrollbar-thin -mx-1 overflow-x-auto px-1 pb-1">
          <Segmented<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: "open", label: "Open", count: count("open") },
              { value: "not_started", label: "Not started", count: count("not_started") },
              { value: "in_progress", label: "In progress", count: count("in_progress") },
              { value: "blocked", label: "Blocked", count: count("blocked") },
              { value: "overdue", label: "Overdue", count: count("overdue") },
              { value: "completed", label: "Completed", count: count("completed") },
              { value: "all", label: "All", count: all.length },
            ]}
          />
        </div>
        <Select value={owner} onChange={(e) => setOwner(e.target.value)} className="w-auto min-w-[160px]" aria-label="Owner">
          <option value="">Everyone</option>
          {dir?.people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </div>
      {error ? <ErrorNote error={error} onRetry={() => mutate()} /> : null}
      {!data ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={<ListChecks />} title={all.length ? "No tasks in this view" : "No tasks yet"} description={all.length ? "Try another filter." : "Tasks are created from meeting action items, from commitments, or manually."} />
        </Card>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {rows.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors hover:bg-surface-2/40">
              <button
                aria-label={t.status === "completed" ? "Mark not started" : "Mark completed"}
                onClick={() => setStatus(t, t.status === "completed" ? "not_started" : "completed")}
                className={cn(
                  "flex size-[18px] shrink-0 items-center justify-center rounded-full border transition-colors",
                  t.status === "completed" ? "border-good bg-good text-white" : "border-line-strong hover:border-ink-3",
                )}
              >
                {t.status === "completed" && (
                  <svg viewBox="0 0 12 12" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M2.5 6.5 5 9l4.5-6" />
                  </svg>
                )}
              </button>
              <button onClick={() => inspector.open("task", t.id)} className="min-w-0 flex-1 text-left">
                <div className="flex items-center gap-2">
                  <PriorityMark priority={t.priority} />
                  <span className={cn("truncate text-[13.5px] font-medium", t.status === "completed" && "text-ink-4 line-through")}>{t.title}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 pl-5 text-xs text-ink-4">
                  <ProjectTag project={t.project} />
                  {t.commitment && <span className="truncate">↳ {t.commitment.normalized}</span>}
                  {!t.commitment && t.meeting && <span className="truncate">from {t.meeting.title}</span>}
                </div>
              </button>
              <div className="flex items-center gap-3 pl-8 sm:pl-0">
                <span className="flex w-32 items-center gap-1.5 text-xs">
                  {t.owner ? (
                    <>
                      <Avatar name={t.owner.name} color={t.owner.color} size={18} />
                      <span className="truncate">{t.owner.name}</span>
                    </>
                  ) : (
                    <span className="text-warn">Unassigned</span>
                  )}
                </span>
                <DueLabel date={t.due_date} done={t.status === "completed"} className="w-24" />
                <Select
                  value={t.status}
                  onChange={(e) => setStatus(t, e.target.value as TaskStatus)}
                  aria-label="Status"
                  className={cn(
                    "h-7 w-[124px] text-xs",
                    t.status === "blocked" && "border-warn/40 text-warn",
                    t.is_overdue && t.status !== "blocked" && "border-bad/40 text-bad",
                  )}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                      {t.is_overdue && s.value === t.status ? " · overdue" : ""}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

function NewTask({ people, projects, onDone }: { people: Person[]; projects: Project[]; onDone: () => void }) {
  const toast = useToast();
  const [title, setTitle] = React.useState("");
  const [owner, setOwner] = React.useState("");
  const [project, setProject] = React.useState("");
  const [due, setDue] = React.useState("");
  const [priority, setPriority] = React.useState("medium");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api("/api/tasks", { method: "POST", json: { title, owner_person_id: owner || null, project_id: project || null, due_date: due || null, priority } });
      toast("Task created");
      await refreshAll();
      onDone();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card className="mb-4 p-4">
      <form onSubmit={submit} className="grid gap-2 md:grid-cols-[1fr_150px_150px_140px_120px_auto]">
        <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs to be done?" required maxLength={300} />
        <Select value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="Owner">
          <option value="">Unassigned</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select value={project} onChange={(e) => setProject(e.target.value)} aria-label="Project">
          <option value="">No project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" />
        <Select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Priority">
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </Select>
        <Button type="submit" variant="primary" loading={saving}>
          Add
        </Button>
      </form>
      {error ? <ErrorNote className="mt-2" error={error} /> : null}
    </Card>
  );
}
