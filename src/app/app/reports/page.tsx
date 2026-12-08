"use client";
import * as React from "react";
import { AlertTriangle, CheckCircle2, CircleDashed, CircleSlash, FileBarChart } from "lucide-react";
import Link from "next/link";
import { Avatar, Card, CardHeader, EmptyState, ErrorNote, PageHeader, Skeleton } from "@/components/ui";
import { useApi } from "@/lib/client";
import { cn, formatDate } from "@/lib/utils";
import type { Project } from "@/lib/types";

type PersonRow = { id: string; name: string; color: string; title: string | null; total: number; fulfilled: number; on_time: number; overdue: number; open: number; abandoned: number; missed_deadlines: number };
type Week = { week: string; meetings: number; commitments_made: number; commitments_fulfilled: number };
type Report = { people: PersonRow[]; projects: Project[]; weekly: Week[]; outcomes: { status: string; count: number }[] };

/** Fulfilled ÷ (fulfilled + abandoned + overdue): only commitments whose outcome is known count. */
const score = (p: { fulfilled: number; abandoned: number; overdue: number }) => {
  const denom = p.fulfilled + p.abandoned + p.overdue;
  return denom ? Math.round((p.fulfilled / denom) * 100) : null;
};

export default function ReportsPage() {
  const { data, error, mutate } = useApi<Report>("/api/reports");
  return (
    <div className="animate-fade-in">
      <PageHeader title="Reports" description="Follow-through across people, projects and time, computed live from your meeting records." />
      {error ? <ErrorNote error={error} onRetry={() => mutate()} /> : null}
      {!data ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-72 rounded-xl lg:col-span-2" />
        </div>
      ) : data.outcomes.length === 0 ? (
        <Card>
          <EmptyState icon={<FileBarChart />} title="No data yet" description="Reports appear once meetings produce commitments." />
        </Card>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
            <Outcomes outcomes={data.outcomes} />
            <Weekly weeks={data.weekly} />
          </div>
          <People people={data.people.filter((p) => p.total > 0)} />
          <Projects projects={data.projects} />
        </div>
      )}
    </div>
  );
}

const OUTCOMES = [
  { key: "fulfilled", label: "Fulfilled", color: "var(--good)", icon: CheckCircle2 },
  { key: "in_progress", label: "In progress", color: "var(--info)", icon: CircleDashed },
  { key: "open", label: "Open", color: "var(--border-strong)", icon: CircleDashed },
  { key: "overdue", label: "Overdue", color: "var(--bad)", icon: AlertTriangle },
  { key: "abandoned", label: "Abandoned", color: "var(--ink-4)", icon: CircleSlash },
] as const;

function Outcomes({ outcomes }: { outcomes: Report["outcomes"] }) {
  const by = Object.fromEntries(outcomes.map((o) => [o.status, o.count])) as Record<string, number>;
  const total = outcomes.reduce((s, o) => s + o.count, 0);
  const fulfilled = by.fulfilled ?? 0;
  const ft = score({ fulfilled, abandoned: by.abandoned ?? 0, overdue: by.overdue ?? 0 });
  return (
    <Card>
      <CardHeader title="Commitment outcomes" description={`${total} commitments tracked`} />
      <div className="border-t border-line p-4">
        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-semibold tabular-nums tracking-tight">{ft ?? "—"}</span>
          {ft !== null && <span className="text-sm text-ink-3">% follow-through</span>}
        </div>
        <p className="mt-1 text-xs text-ink-4">Fulfilled ÷ (fulfilled + overdue + abandoned). Commitments not yet due don’t count against anyone.</p>
        <div className="mt-4 flex h-3 gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Commitment outcome distribution">
          {OUTCOMES.filter((o) => by[o.key]).map((o) => (
            <div key={o.key} title={`${o.label}: ${by[o.key]}`} style={{ width: `${(by[o.key] / total) * 100}%`, background: o.color }} />
          ))}
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
          {OUTCOMES.map((o) => (
            <li key={o.key} className="flex items-center gap-2">
              <span className="size-2.5 rounded-sm" style={{ background: o.color }} />
              <o.icon className="size-3.5 text-ink-3" />
              <span className="flex-1 text-ink-2">{o.label}</span>
              <span className="tabular-nums font-medium">{by[o.key] ?? 0}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function Weekly({ weeks }: { weeks: Week[] }) {
  const [hover, setHover] = React.useState<number | null>(null);
  const max = Math.max(1, ...weeks.flatMap((w) => [w.commitments_made, w.commitments_fulfilled]));
  const ticks = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.round(max / 2), max];
  const H = 160;
  return (
    <Card>
      <CardHeader
        title="Commitments made vs fulfilled"
        description="Per week, last 8 weeks"
        action={
          <div className="flex items-center gap-3 text-xs text-ink-3">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-[var(--series-1)]" /> Made
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-[var(--series-2)]" /> Fulfilled
            </span>
          </div>
        }
      />
      <div className="border-t border-line p-4">
        <div className="relative flex gap-2" style={{ height: H + 24 }}>
          <div className="relative w-5 shrink-0 text-right text-[10px] tabular-nums text-ink-4" style={{ height: H }}>
            {ticks.map((t) => (
              <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: H - (t / max) * H }}>
                {t}
              </span>
            ))}
          </div>
          <div className="relative flex-1">
            {ticks.map((t) => (
              <div key={t} className="absolute inset-x-0 border-t border-[var(--grid)]" style={{ top: H - (t / max) * H }} />
            ))}
            <div className="relative flex items-end gap-1" style={{ height: H }}>
              {weeks.map((w, i) => (
                <div
                  key={w.week}
                  className="group relative flex h-full flex-1 items-end justify-center gap-[2px]"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                >
                  {hover === i && <div className="absolute inset-y-0 -inset-x-0.5 rounded bg-surface-2/70" />}
                  <div className="relative w-[38%] max-w-4 rounded-t-[4px] bg-[var(--series-1)]" style={{ height: `${(w.commitments_made / max) * 100}%`, minHeight: w.commitments_made ? 2 : 0 }} />
                  <div className="relative w-[38%] max-w-4 rounded-t-[4px] bg-[var(--series-2)]" style={{ height: `${(w.commitments_fulfilled / max) * 100}%`, minHeight: w.commitments_fulfilled ? 2 : 0 }} />
                  {hover === i && (
                    <div className="pointer-events-none absolute bottom-full z-10 mb-1 w-max rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] shadow-pop">
                      <div className="mb-1 font-medium">Week of {formatDate(w.week)}</div>
                      <div className="flex items-center gap-1.5">
                        <span className="size-2 rounded-sm bg-[var(--series-1)]" /> {w.commitments_made} made
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="size-2 rounded-sm bg-[var(--series-2)]" /> {w.commitments_fulfilled} fulfilled
                      </div>
                      <div className="mt-0.5 text-ink-4">{w.meetings} meetings</div>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex gap-1">
              {weeks.map((w, i) => (
                <div key={w.week} className="flex-1 text-center text-[10px] text-ink-4">
                  {i % 2 === weeks.length % 2 ? formatDate(w.week) : ""}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function People({ people }: { people: PersonRow[] }) {
  return (
    <Card>
      <CardHeader title="Follow-through by person" description="Commitments owned, and what happened to them" />
      <div className="overflow-x-auto border-t border-line">
        <table className="w-full min-w-[680px] text-[13px]">
          <thead>
            <tr className="border-b border-line bg-surface-2/50 text-left text-[11px] font-medium uppercase tracking-wide text-ink-4">
              <th className="px-4 py-2 font-medium">Person</th>
              <th className="px-2 py-2 font-medium">Outcomes</th>
              <th className="px-2 py-2 text-right font-medium">Owned</th>
              <th className="px-2 py-2 text-right font-medium">Fulfilled</th>
              <th className="px-2 py-2 text-right font-medium">Overdue</th>
              <th className="px-2 py-2 text-right font-medium">Missed deadlines</th>
              <th className="px-4 py-2 text-right font-medium">Follow-through</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {people.map((p) => {
              const s = score(p);
              const segs = [
                { n: p.fulfilled, c: "var(--good)", l: "fulfilled" },
                { n: p.open, c: "var(--border-strong)", l: "open" },
                { n: p.overdue, c: "var(--bad)", l: "overdue" },
                { n: p.abandoned, c: "var(--ink-4)", l: "abandoned" },
              ];
              return (
                <tr key={p.id} className="hover:bg-surface-2/40">
                  <td className="px-4 py-2.5">
                    <Link href={`/app/commitments?owner=${p.id}&status=all`} className="flex items-center gap-2 hover:underline">
                      <Avatar name={p.name} color={p.color} size={22} />
                      <span className="font-medium">{p.name}</span>
                      {p.title && <span className="hidden text-xs text-ink-4 lg:inline">{p.title}</span>}
                    </Link>
                  </td>
                  <td className="px-2 py-2.5">
                    <div className="flex h-2 w-40 gap-[2px] overflow-hidden rounded-full bg-surface-2" title={segs.map((x) => `${x.n} ${x.l}`).join(", ")}>
                      {segs.filter((x) => x.n).map((x) => (
                        <div key={x.l} style={{ width: `${(x.n / p.total) * 100}%`, background: x.c }} />
                      ))}
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{p.total}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{p.fulfilled}</td>
                  <td className={cn("px-2 py-2.5 text-right tabular-nums", p.overdue > 0 && "font-medium text-bad")}>{p.overdue}</td>
                  <td className={cn("px-2 py-2.5 text-right tabular-nums", p.missed_deadlines > 0 && "font-medium text-warn")}>{p.missed_deadlines}</td>
                  <td className="px-4 py-2.5 text-right font-medium tabular-nums">{s === null ? <span className="text-ink-4">—</span> : `${s}%`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line px-4 py-2.5 text-[11px] text-ink-4">
        Bar: <span className="text-good">fulfilled</span> · open · <span className="text-bad">overdue</span> · abandoned. Figures describe recorded meeting data only. Use them to start conversations, not to judge people.
      </p>
    </Card>
  );
}

function Projects({ projects }: { projects: Project[] }) {
  if (!projects.length) return null;
  return (
    <Card>
      <CardHeader title="Projects" />
      <div className="grid gap-px border-t border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {projects.map((p) => (
          <Link key={p.id} href={`/app/graph?project=${p.id}`} className="bg-surface p-4 hover:bg-surface-2/60">
            <div className="flex items-center gap-2 text-[13px] font-medium">
              <span className="size-2 rounded-full" style={{ background: p.color }} />
              {p.name}
            </div>
            <div className="mt-3 flex gap-6 text-xs text-ink-3">
              <div>
                <div className="text-lg font-semibold tabular-nums text-ink">{p.meeting_count ?? 0}</div>
                meetings
              </div>
              <div>
                <div className="text-lg font-semibold tabular-nums text-ink">{p.open_commitments ?? 0}</div>
                open commitments
              </div>
            </div>
          </Link>
        ))}
      </div>
    </Card>
  );
}
