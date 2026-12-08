"use client";
import * as React from "react";
import Link from "next/link";
import { FileAudio, FileText, Plus, Search } from "lucide-react";
import { AvatarStack, Badge, Button, Card, EmptyState, ErrorNote, Input, PageHeader, ProjectTag, SampleBadge, Skeleton } from "@/components/ui";
import { useApi } from "@/lib/client";
import { formatDate, plural } from "@/lib/utils";
import type { MeetingListItem } from "@/lib/types";

export default function MeetingsPage() {
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const { data, error, mutate } = useApi<{ meetings: MeetingListItem[] }>(`/api/meetings${debounced ? `?q=${encodeURIComponent(debounced)}` : ""}`);

  const groups = React.useMemo(() => {
    const map = new Map<string, MeetingListItem[]>();
    for (const m of data?.meetings ?? []) {
      const key = new Date(m.occurred_at).toLocaleDateString("en-US", { month: "long", year: "numeric" });
      map.set(key, [...(map.get(key) ?? []), m]);
    }
    return [...map.entries()];
  }, [data]);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Meetings"
        description="Every conversation, with the decisions, commitments and tasks it produced."
        actions={
          <Button asChild variant="primary">
            <Link href="/app/meetings/new">
              <Plus /> New meeting
            </Link>
          </Button>
        }
      />
      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-4" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles, summaries and transcripts…" className="pl-9" />
      </div>
      {error ? <ErrorNote error={error} onRetry={() => mutate()} /> : null}
      {!data ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : data.meetings.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileText />}
            title={debounced ? "No meetings match" : "No meetings yet"}
            description={debounced ? `Nothing in titles, summaries or transcripts matches “${debounced}”.` : "Paste a transcript or upload a recording to get started."}
            action={
              !debounced && (
                <Button asChild variant="primary">
                  <Link href="/app/meetings/new">
                    <Plus /> Add meeting
                  </Link>
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.map(([month, meetings]) => (
            <section key={month}>
              <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-4">{month}</h2>
              <Card className="divide-y divide-line overflow-hidden">
                {meetings.map((m) => (
                  <Link key={m.id} href={`/app/meetings/${m.id}`} className="flex gap-4 px-4 py-3.5 transition-colors hover:bg-surface-2/60">
                    <div className="w-11 shrink-0 pt-0.5 text-center">
                      <div className="text-[10px] font-medium uppercase text-ink-4">{formatDate(m.occurred_at, { weekday: "short" })}</div>
                      <div className="text-lg font-semibold leading-tight tabular-nums">{new Date(m.occurred_at).getDate()}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-medium">{m.title}</span>
                        {m.is_sample && <SampleBadge />}
                        {m.source === "audio" && <FileAudio className="size-3.5 text-ink-4" aria-label="From audio" />}
                        {m.analysis_status === "pending" && <Badge tone="warn">Needs analysis</Badge>}
                        {m.analysis_status === "failed" && <Badge tone="bad">Analysis failed</Badge>}
                      </div>
                      {m.summary && <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-3">{m.summary}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-4">
                        <ProjectTag project={m.project} />
                        <span className="capitalize">{m.meeting_type.replace(/_/g, " ")}</span>
                        {m.duration_minutes ? <span>{m.duration_minutes} min</span> : null}
                        <span>
                          {plural(m.decision_count, "decision")} · {plural(m.commitment_count, "commitment")} · {plural(m.task_count, "task")}
                        </span>
                      </div>
                    </div>
                    <div className="hidden shrink-0 sm:block">
                      <AvatarStack people={m.participants} />
                    </div>
                  </Link>
                ))}
              </Card>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
