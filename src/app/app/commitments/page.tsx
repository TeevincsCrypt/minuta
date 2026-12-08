"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CircleCheckBig, History, Repeat2, Search } from "lucide-react";
import { Avatar, Badge, Card, CommitmentStatusBadge, DueLabel, EmptyState, ErrorNote, Input, PageHeader, ProjectTag, Segmented, Select, Skeleton } from "@/components/ui";
import { useInspector } from "@/components/inspector";
import { useApi } from "@/lib/client";
import { formatDate } from "@/lib/utils";
import type { Commitment, Person, Project } from "@/lib/types";

type Filter = "active" | "overdue" | "upcoming" | "new" | "repeated" | "fulfilled" | "abandoned" | "all";

const isActive = (c: Commitment) => c.status === "open" || c.status === "in_progress";
const daysFromToday = (d: string) => Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)) / 86_400_000);

const MATCH: Record<Filter, (c: Commitment) => boolean> = {
  active: isActive,
  overdue: (c) => c.effective_status === "overdue",
  upcoming: (c) => isActive(c) && c.effective_status !== "overdue" && c.due_date !== null && daysFromToday(c.due_date) <= 7,
  new: (c) => Date.now() - Date.parse(c.created_at) < 7 * 86_400_000,
  repeated: (c) => Boolean(c.previous) || c.deadline_changes > 0,
  fulfilled: (c) => c.status === "fulfilled",
  abandoned: (c) => c.status === "abandoned",
  all: () => true,
};

export default function CommitmentsPage() {
  return (
    <React.Suspense>
      <Commitments />
    </React.Suspense>
  );
}

function Commitments() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const inspector = useInspector();
  const filter = (params.get("status") as Filter) || "active";
  const owner = params.get("owner") ?? "";
  const project = params.get("project") ?? "";
  const [q, setQ] = React.useState("");

  const qs = new URLSearchParams();
  if (owner) qs.set("owner", owner);
  if (project) qs.set("project", project);
  const { data, error, mutate } = useApi<{ commitments: Commitment[] }>(`/api/commitments${qs.size ? `?${qs}` : ""}`);
  const { data: dir } = useApi<{ people: Person[]; projects: Project[] }>("/api/people");

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  const all = data?.commitments ?? [];
  const needle = q.trim().toLowerCase();
  const rows = all.filter(MATCH[filter] ?? MATCH.active).filter((c) => !needle || `${c.normalized} ${c.original_statement} ${c.owner?.name ?? ""}`.toLowerCase().includes(needle));
  const count = (f: Filter) => all.filter(MATCH[f]).length;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Commitments"
        description="Every promise made in a meeting, who owns it, when it’s due and what happened next."
      />
      <div className="mb-4 space-y-3">
        <div className="scrollbar-thin -mx-1 overflow-x-auto px-1 pb-1">
          <Segmented<Filter>
            value={filter}
            onChange={(v) => setParam("status", v === "active" ? "" : v)}
            options={[
              { value: "active", label: "Active", count: count("active") },
              { value: "overdue", label: "Overdue", count: count("overdue") },
              { value: "upcoming", label: "Due ≤ 7 days", count: count("upcoming") },
              { value: "new", label: "New", count: count("new") },
              { value: "repeated", label: "Repeated", count: count("repeated") },
              { value: "fulfilled", label: "Fulfilled", count: count("fulfilled") },
              { value: "abandoned", label: "Abandoned", count: count("abandoned") },
              { value: "all", label: "All", count: all.length },
            ]}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-4" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter commitments…" className="pl-9" />
          </div>
          <Select value={owner} onChange={(e) => setParam("owner", e.target.value)} className="w-auto min-w-[160px]" aria-label="Owner">
            <option value="">All owners</option>
            {dir?.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Select value={project} onChange={(e) => setParam("project", e.target.value)} className="w-auto min-w-[160px]" aria-label="Project">
            <option value="">All projects</option>
            {dir?.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error ? <ErrorNote error={error} onRetry={() => mutate()} /> : null}
      {!data ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CircleCheckBig />}
            title={all.length === 0 ? "No commitments yet" : "Nothing here"}
            description={all.length === 0 ? "Commitments appear when you analyse a meeting transcript." : "No commitments match this view."}
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,1fr)_150px_170px_110px] gap-4 border-b border-line bg-surface-2/50 px-4 py-2 text-[11px] font-medium uppercase tracking-wide text-ink-4 md:grid">
            <span>Commitment</span>
            <span>Owner</span>
            <span>Source</span>
            <span className="text-right">Status</span>
          </div>
          <div className="divide-y divide-line">
            {rows.map((c) => (
              <div
                key={c.id}
                role="button"
                tabIndex={0}
                onClick={() => inspector.open("commitment", c.id)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), inspector.open("commitment", c.id))}
                className="grid w-full cursor-pointer gap-2 px-4 py-3 text-left transition-colors hover:bg-surface-2/60 md:grid-cols-[minmax(0,1fr)_150px_170px_110px] md:items-center md:gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[13.5px] font-medium">{c.normalized}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-4">
                    <DueLabel date={c.due_date} done={!isActive(c)} />
                    <ProjectTag project={c.project} />
                    {c.missed_deadlines > 0 ? (
                      <span className="inline-flex items-center gap-1 text-warn">
                        <Repeat2 className="size-3" /> Deadline missed {c.missed_deadlines}×
                      </span>
                    ) : c.deadline_changes > 0 ? (
                      <span className="inline-flex items-center gap-1 text-warn">
                        <Repeat2 className="size-3" /> Deadline moved {c.deadline_changes}×
                      </span>
                    ) : null}
                    {c.mention_count > 0 && (
                      <span className="inline-flex items-center gap-1" title="Times this commitment came up in later meetings">
                        <History className="size-3" /> {c.mention_count} follow-up{c.mention_count === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[13px]">
                  {c.owner ? (
                    <>
                      <Avatar name={c.owner.name} color={c.owner.color} size={20} />
                      <span className="truncate">{c.owner.name}</span>
                    </>
                  ) : (
                    <Badge tone="warn">Unassigned</Badge>
                  )}
                </div>
                <div className="min-w-0 text-xs text-ink-3">
                  <Link href={`/app/meetings/${c.meeting.id}`} onClick={(e) => e.stopPropagation()} className="block truncate hover:text-ink hover:underline">
                    {c.meeting.title}
                  </Link>
                  <span className="text-ink-4">{formatDate(c.meeting.occurred_at)}</span>
                </div>
                <div className="md:text-right">
                  <CommitmentStatusBadge status={c.effective_status} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
