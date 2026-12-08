"use client";
import * as React from "react";
import Link from "next/link";
import { Gavel, Search } from "lucide-react";
import { AvatarStack, Badge, Card, EmptyState, ErrorNote, Input, PageHeader, ProjectTag, Segmented, Skeleton } from "@/components/ui";
import { useInspector } from "@/components/inspector";
import { useApi } from "@/lib/client";
import { cn, formatDate, plural } from "@/lib/utils";
import type { Decision } from "@/lib/types";

type Status = "" | "active" | "revisited" | "superseded" | "reversed";

export default function DecisionsPage() {
  const inspector = useInspector();
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [status, setStatus] = React.useState<Status>("");
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const qs = new URLSearchParams();
  if (debounced) qs.set("q", debounced);
  if (status) qs.set("status", status);
  const { data, error, mutate } = useApi<{ decisions: Decision[] }>(`/api/decisions${qs.size ? `?${qs}` : ""}`);

  return (
    <div className="animate-fade-in">
      <PageHeader title="Decisions" description="A searchable log of what the team decided, where, and who was involved." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-4" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search decisions, e.g. “pricing” or “launch date”" className="pl-9" />
        </div>
        <Segmented<Status>
          value={status}
          onChange={setStatus}
          options={[
            { value: "", label: "All" },
            { value: "active", label: "Active" },
            { value: "revisited", label: "Revisited" },
            { value: "superseded", label: "Superseded" },
            { value: "reversed", label: "Reversed" },
          ]}
        />
      </div>
      {error ? <ErrorNote error={error} onRetry={() => mutate()} /> : null}
      {!data ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : data.decisions.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Gavel />}
            title={debounced ? "No matching decisions" : "No decisions yet"}
            description={debounced ? `Nothing matches “${debounced}”. Try fewer or different words.` : "Decisions appear when you analyse meeting transcripts."}
          />
        </Card>
      ) : (
        <>
          {debounced && <p className="mb-2 text-xs text-ink-4">{plural(data.decisions.length, "result")}, ranked by relevance</p>}
          <Card className="divide-y divide-line overflow-hidden">
            {data.decisions.map((d) => {
              const inactive = d.status === "superseded" || d.status === "reversed";
              return (
                <div
                  key={d.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => inspector.open("decision", d.id)}
                  onKeyDown={(e) => e.key === "Enter" && inspector.open("decision", d.id)}
                  className="flex cursor-pointer gap-4 px-4 py-3.5 transition-colors hover:bg-surface-2/60"
                >
                  <div className="w-14 shrink-0 pt-0.5 text-xs tabular-nums text-ink-4">{formatDate(d.decided_on)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn("text-[14px] font-medium", inactive && "text-ink-3 line-through decoration-ink-4")}>{d.title}</span>
                      {d.status !== "active" && (
                        <Badge tone={inactive ? "neutral" : "warn"} className="capitalize">
                          {d.status}
                        </Badge>
                      )}
                    </div>
                    {d.explanation && <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-3">{d.explanation}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-4">
                      <ProjectTag project={d.project} />
                      <Link href={`/app/meetings/${d.meeting.id}`} onClick={(e) => e.stopPropagation()} className="hover:text-ink hover:underline">
                        {d.meeting.title}
                      </Link>
                      {d.commitment_count > 0 && <span>{plural(d.commitment_count, "linked commitment")}</span>}
                    </div>
                  </div>
                  <div className="hidden shrink-0 sm:block">
                    <AvatarStack people={d.people} />
                  </div>
                </div>
              );
            })}
          </Card>
        </>
      )}
    </div>
  );
}
