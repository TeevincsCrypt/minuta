"use client";
import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ChevronRight,
  Compass,
  Plus,
  RefreshCw,
  Repeat2,
  Sparkles,
  TriangleAlert,
  UserX,
  X,
  OctagonAlert,
  HelpCircle,
} from "lucide-react";
import { AINote, Avatar, AvatarStack, Badge, Button, Card, CardHeader, CommitmentStatusBadge, DueLabel, EmptyState, ErrorNote, PageHeader, ProjectTag, SampleBadge, Skeleton, useToast } from "@/components/ui";
import { useInspector } from "@/components/inspector";
import { useAppUI, useWorkspace } from "@/components/app-shell";
import { api, ApiError, useApi } from "@/lib/client";
import { cn, formatDate, plural, timeAgo } from "@/lib/utils";
import type { Commitment, DailyBriefing, DashboardData, Signal, SignalRef } from "@/lib/types";

export default function OverviewPage() {
  const { data, error, mutate } = useApi<DashboardData>("/api/dashboard");
  const me = useWorkspace();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const name = me?.user.display_name && me.user.display_name !== "Guest" ? `, ${me.user.display_name.split(" ")[0]}` : "";

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow={new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        title={`${greeting}${name}`}
        actions={
          <>
            <Button asChild>
              <Link href="/app/briefings/new">
                <CalendarClock /> Prepare briefing
              </Link>
            </Button>
            <Button asChild variant="primary">
              <Link href="/app/meetings/new">
                <Plus /> New meeting
              </Link>
            </Button>
          </>
        }
      />
      {error ? <ErrorNote error={error} onRetry={() => mutate()} /> : null}
      {me?.workspace.is_demo && <DemoGuide />}
      {!data ? (
        <OverviewSkeleton />
      ) : data.stats.meetings === 0 ? (
        <Card>
          <EmptyState
            icon={<Sparkles />}
            title="Your workspace is ready"
            description="Add your first meeting transcript. MINUTA will extract decisions, commitments and tasks for you to review, then track them across future meetings."
            action={
              <Button asChild variant="primary">
                <Link href="/app/meetings/new">
                  <Plus /> Add your first meeting
                </Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-5">
          <BriefingCard data={data} onRefresh={() => mutate()} />
          <StatsRow stats={data.stats} />
          <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
            <AttentionCard overdue={data.overdue} upcoming={data.upcoming} />
            <SignalsCard signals={data.signals} />
          </div>
          <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
            <RecentMeetings data={data} />
            <ActivityCard data={data} />
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

function deterministicSummary(d: DashboardData) {
  const s = d.stats;
  const parts = [`${plural(s.active_commitments, "active commitment")}`];
  if (s.due_soon) parts.push(`${s.due_soon} due in the next 7 days`);
  parts.push(s.overdue_commitments ? `${s.overdue_commitments} overdue` : "nothing overdue");
  const repeated = d.signals.find((x) => x.kind === "repeated_discussion");
  return `You have ${parts.join(", ")}.${repeated ? ` ${repeated.title}.` : ""}`;
}

function BriefingCard({ data, onRefresh }: { data: DashboardData; onRefresh: () => void }) {
  const [generated, setBriefing] = React.useState<DailyBriefing | null>(null);
  const briefing = generated ?? data.briefing;
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);
  const stale = !briefing || new Date(briefing.generated_at).toDateString() !== new Date().toDateString();

  const generate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ briefing: DailyBriefing }>("/api/insights/daily", { method: "POST" });
      setBriefing(res.briefing);
      onRefresh();
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="relative overflow-hidden">
      <div className="pointer-events-none absolute -right-24 -top-24 size-64 rounded-full bg-accent/20 blur-3xl" />
      <div className="relative grid gap-6 p-5 sm:p-6 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-ink-3">
            <Sparkles className="size-3.5" /> Daily briefing
            {briefing && <span className="text-ink-4">· generated {timeAgo(briefing.generated_at)}</span>}
          </div>
          {briefing ? (
            <p className="mt-3 font-display text-[20px] font-bold leading-[1.4] tracking-[-0.01em] text-ink sm:text-[22px]">
              {briefing.greeting} {briefing.briefing}
            </p>
          ) : (
            <p className="mt-3 font-display text-[20px] font-bold leading-[1.4] tracking-[-0.01em] text-ink sm:text-[22px]">{deterministicSummary(data)}</p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant={briefing && !stale ? "secondary" : "accent"} size="sm" onClick={generate} loading={loading}>
              {briefing ? <RefreshCw /> : <Sparkles />}
              {briefing ? (stale ? "Refresh for today" : "Regenerate") : "Generate AI briefing"}
            </Button>
            {!briefing && <span className="text-xs text-ink-4">Summary above is computed from your records. The AI briefing explains what to focus on.</span>}
          </div>
          {error ? (
            <ErrorNote className="mt-3" error={error instanceof ApiError && error.code === "ai_unavailable" ? new Error(`${error.message} The figures and detected patterns below still work.`) : error} />
          ) : null}
          <AINote className="mt-3" />
        </div>
        <div className="space-y-2">
          {briefing?.focus.length ? (
            briefing.focus.map((f, i) => (
              <div key={i} className="rounded-lg border border-line bg-surface/80 p-3">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded bg-accent text-[10px] font-bold text-accent-ink">{i + 1}</span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold">{f.title}</div>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-3">{f.detail}</p>
                    {f.refs.length > 0 && <RefLinks refs={f.refs} />}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="grid h-full content-center gap-2 rounded-lg border border-dashed border-line p-4 text-xs text-ink-3">
              {data.signals.slice(0, 3).map((s, i) => (
                <div key={i} className="flex items-start gap-2">
                  <SignalIcon kind={s.kind} />
                  <span>{s.title}</span>
                </div>
              ))}
              {data.signals.length === 0 && <span>No risks detected in your recorded meetings.</span>}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function RefLinks({ refs }: { refs: SignalRef[] }) {
  const inspector = useInspector();
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {refs.slice(0, 3).map((r) => {
        const cls = "inline-flex max-w-[220px] items-center gap-1 truncate rounded bg-surface-2 px-1.5 py-0.5 text-[11px] text-ink-2 hover:bg-surface-3";
        if (r.type === "meeting")
          return (
            <Link key={r.id} href={`/app/meetings/${r.id}`} className={cls}>
              {r.label}
            </Link>
          );
        if (r.type === "commitment" || r.type === "decision" || r.type === "task")
          return (
            <button key={r.id} className={cls} onClick={() => inspector.open(r.type as "commitment", r.id)}>
              {r.label}
            </button>
          );
        if (r.type === "project")
          return (
            <Link key={r.id} href={`/app/graph?project=${r.id}`} className={cls}>
              {r.label}
            </Link>
          );
        return null;
      })}
    </div>
  );
}

function StatsRow({ stats }: { stats: DashboardData["stats"] }) {
  const tiles = [
    { label: "Meetings", value: stats.meetings, href: "/app/meetings" },
    { label: "Decisions", value: stats.decisions, href: "/app/decisions" },
    { label: "Active commitments", value: stats.active_commitments, href: "/app/commitments?status=active" },
    { label: "Fulfilled", value: stats.fulfilled_commitments, href: "/app/commitments?status=fulfilled" },
    { label: "Overdue", value: stats.overdue_commitments, href: "/app/commitments?status=overdue", alert: stats.overdue_commitments > 0 },
  ];
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-card sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map((t) => (
        <Link key={t.label} href={t.href} className="group bg-surface p-4 transition-colors hover:bg-surface-2/60">
          <div className="flex items-center gap-1.5 text-xs text-ink-3">
            {t.alert && <AlertTriangle className="size-3 text-bad" />}
            {t.label}
          </div>
          <div className={cn("mt-1.5 font-display text-[28px] font-extrabold tabular-nums tracking-tight", t.alert && "text-bad")}>{t.value}</div>
        </Link>
      ))}
      <Link href="/app/reports" className="col-span-2 bg-surface p-4 transition-colors hover:bg-surface-2/60 sm:col-span-1" title="Share of commitments that came due (or were closed) and were fulfilled">
        <div className="text-xs text-ink-3">Follow-through</div>
        <div className="mt-1.5 flex items-baseline gap-1 font-display text-[28px] font-extrabold tabular-nums tracking-tight text-accent-text">
          {stats.follow_through_score ?? "—"}
          {stats.follow_through_score !== null && <span className="text-sm font-medium text-ink-3">%</span>}
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
          <div className="h-full rounded-full bg-accent" style={{ width: `${stats.follow_through_score ?? 0}%` }} />
        </div>
      </Link>
    </div>
  );
}

function CommitmentRow({ c }: { c: Commitment }) {
  const inspector = useInspector();
  return (
    <button onClick={() => inspector.open("commitment", c.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-2/60">
      {c.owner ? <Avatar name={c.owner.name} color={c.owner.color} size={22} /> : <span className="size-[22px] rounded-full border border-dashed border-line-strong" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium">{c.normalized}</span>
        <span className="block truncate text-xs text-ink-4">
          {c.owner?.name ?? "Unassigned"} · from {c.meeting.title}
          {c.missed_deadlines > 0 ? ` · deadline missed ${c.missed_deadlines}×` : ""}
        </span>
      </span>
      <DueLabel date={c.due_date} className="hidden sm:inline-flex" />
      <CommitmentStatusBadge status={c.effective_status} />
    </button>
  );
}

function AttentionCard({ overdue, upcoming }: { overdue: Commitment[]; upcoming: Commitment[] }) {
  return (
    <Card>
      <CardHeader
        title="Needs attention"
        description="Overdue promises and deadlines in the next 7 days"
        action={
          <Link href="/app/commitments" className="inline-flex items-center gap-0.5 text-xs text-ink-3 hover:text-ink">
            All commitments <ChevronRight className="size-3" />
          </Link>
        }
      />
      {overdue.length + upcoming.length === 0 ? (
        <EmptyState title="Nothing due" description="No overdue commitments and no deadlines this week." className="py-8" />
      ) : (
        <div className="divide-y divide-line border-t border-line">
          {overdue.map((c) => (
            <CommitmentRow key={c.id} c={c} />
          ))}
          {upcoming.slice(0, 7 - Math.min(overdue.length, 4)).map((c) => (
            <CommitmentRow key={c.id} c={c} />
          ))}
        </div>
      )}
    </Card>
  );
}

function SignalIcon({ kind }: { kind: Signal["kind"] }) {
  const map = {
    overdue: <AlertTriangle className="size-3.5 text-bad" />,
    missed_deadline: <TriangleAlert className="size-3.5 text-warn" />,
    repeated_promise: <Repeat2 className="size-3.5 text-warn" />,
    repeated_discussion: <Repeat2 className="size-3.5 text-info" />,
    blocked: <OctagonAlert className="size-3.5 text-warn" />,
    unresolved_responsibility: <UserX className="size-3.5 text-ink-3" />,
    recurring_question: <HelpCircle className="size-3.5 text-info" />,
  };
  return <span className="mt-0.5 shrink-0">{map[kind]}</span>;
}

function SignalsCard({ signals }: { signals: Signal[] }) {
  return (
    <Card>
      <CardHeader title="Commitment patterns" description="Detected from your recorded meetings" icon={<Activity />} />
      {signals.length === 0 ? (
        <EmptyState title="No patterns yet" description="Patterns appear as commitments are made, followed up and missed across meetings." className="py-8" />
      ) : (
        <div className="space-y-1 border-t border-line p-2">
          {signals.slice(0, 6).map((s, i) => (
            <div key={i} className="flex gap-2.5 rounded-lg px-2.5 py-2">
              <SignalIcon kind={s.kind} />
              <div className="min-w-0">
                <div className="text-[13px] font-medium leading-snug">{s.title}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-3">{s.detail}</p>
                <RefLinks refs={s.refs} />
              </div>
            </div>
          ))}
          <p className="px-2.5 pb-1 pt-2 text-[11px] text-ink-4">Observations based on recorded meeting data, not independently verified facts.</p>
        </div>
      )}
    </Card>
  );
}

function RecentMeetings({ data }: { data: DashboardData }) {
  return (
    <Card>
      <CardHeader
        title="Recent meetings"
        action={
          <Link href="/app/meetings" className="inline-flex items-center gap-0.5 text-xs text-ink-3 hover:text-ink">
            All meetings <ChevronRight className="size-3" />
          </Link>
        }
      />
      <div className="divide-y divide-line border-t border-line">
        {data.recent_meetings.map((m) => (
          <Link key={m.id} href={`/app/meetings/${m.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2/60">
            <div className="w-11 shrink-0 text-center">
              <div className="text-[10px] font-medium uppercase text-ink-4">{formatDate(m.occurred_at, { month: "short" })}</div>
              <div className="text-lg font-semibold leading-none tabular-nums">{new Date(m.occurred_at).getDate()}</div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-[13px] font-medium">{m.title}</span>
                {m.is_sample && <SampleBadge />}
                {m.analysis_status === "pending" && <Badge tone="warn">Needs analysis</Badge>}
              </div>
              <div className="mt-0.5 flex items-center gap-3 text-xs text-ink-4">
                <ProjectTag project={m.project} />
                <span>
                  {plural(m.decision_count, "decision")} · {plural(m.commitment_count, "commitment")}
                </span>
              </div>
            </div>
            <AvatarStack people={m.participants} />
          </Link>
        ))}
      </div>
    </Card>
  );
}

function ActivityCard({ data }: { data: DashboardData }) {
  return (
    <Card>
      <CardHeader title="Recent activity" />
      <ol className="space-y-3 border-t border-line px-4 py-4">
        {data.activity.map((a) => (
          <li key={a.id} className="flex gap-3 text-[13px]">
            <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", a.actor === "ai" ? "bg-accent-line" : a.actor === "system" ? "bg-ink-4" : "bg-ink")} />
            <div className="min-w-0 flex-1">
              <p className="leading-snug text-ink-2">{a.summary}</p>
              <p className="mt-0.5 text-[11px] text-ink-4">
                {a.actor === "ai" ? "AI · " : a.actor === "system" ? "System · " : ""}
                {timeAgo(a.created_at)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-44 w-full rounded-xl" />
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

const GUIDE_KEY = "minuta-demo-guide";

function DemoGuide() {
  // Read after hydration (server snapshot = hidden) so the guide never flashes or mismatches.
  const stored = React.useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem(GUIDE_KEY),
    () => "hidden",
  );
  const [dismissed, setHidden] = React.useState(false);
  const hidden = dismissed || stored === "hidden";
  const { openAssistant } = useAppUI();
  const toast = useToast();
  const { data } = useApi<{ meetings: { id: string; title: string }[] }>("/api/meetings");
  if (hidden) return null;
  const first = data?.meetings.find((m) => m.title === "Website Redesign Follow-up") ?? data?.meetings[0];
  const steps: { label: string; href?: string; action?: () => void }[] = [
    { label: "Open a meeting and read its transcript", href: first ? `/app/meetings/${first.id}` : "/app/meetings" },
    { label: "See the AI summary, decisions and extracted commitments", href: first ? `/app/meetings/${first.id}#decisions` : "/app/meetings" },
    { label: "Change a commitment’s status", href: "/app/commitments?status=overdue" },
    { label: "Ask the AI assistant a question", action: () => openAssistant("Which commitments are still unfinished?") },
    { label: "Explore the Commitment Graph", href: "/app/graph" },
    { label: "Add a new meeting and watch MINUTA link it to earlier commitments", href: "/app/meetings/new?sample=1" },
    { label: "Prepare a briefing for your next meeting", href: "/app/briefings/new" },
  ];
  return (
    <Card className="mb-5 border-accent-line/50 p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-ink">
          <Compass className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold">Guided demo · 3 minutes</div>
          <p className="text-xs text-ink-3">Acme Studio has six sample meetings. Follow these steps to see how MINUTA connects conversations, commitments and outcomes.</p>
          <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {steps.map((s, i) => {
              const inner = (
                <>
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-line text-[10px] font-semibold text-ink-3">{i + 1}</span>
                  <span className="flex-1">{s.label}</span>
                  <ArrowRight className="size-3 text-ink-4" />
                </>
              );
              const cls = "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] text-ink-2 hover:bg-surface-2 hover:text-ink";
              return (
                <li key={i}>
                  {s.href ? (
                    <Link href={s.href} className={cls}>
                      {inner}
                    </Link>
                  ) : (
                    <button className={cls} onClick={s.action}>
                      {inner}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
        <button
          aria-label="Hide guide"
          className="text-ink-4 hover:text-ink"
          onClick={() => {
            localStorage.setItem(GUIDE_KEY, "hidden");
            setHidden(true);
            toast("Guide hidden. You can reopen it from Settings.");
          }}
        >
          <X className="size-4" />
        </button>
      </div>
    </Card>
  );
}
