"use client";
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, Clock, FileAudio, FileText, Gavel, Handshake, History, ListChecks, MessageCircleQuestion, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import {
  AINote,
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  CommitmentStatusBadge,
  DueLabel,
  EmptyState,
  ErrorNote,
  Modal,
  PriorityMark,
  ProjectTag,
  SampleBadge,
  Skeleton,
  TaskStatusBadge,
  useToast,
} from "@/components/ui";
import { AnalysisReview } from "@/components/analysis-review";
import { useInspector } from "@/components/inspector";
import { useAppUI, useWorkspace } from "@/components/app-shell";
import { api, ApiError, refreshAll, useApi } from "@/lib/client";
import { cn, formatDate, formatDateTime, plural } from "@/lib/utils";
import type { MeetingDetail, Mention } from "@/lib/types";

export default function MeetingPage() {
  return (
    <React.Suspense>
      <Meeting />
    </React.Suspense>
  );
}

const FOLLOW_LABEL: Record<Mention["kind"], { label: string; tone: "good" | "warn" | "bad" | "info" | "neutral" }> = {
  origin: { label: "Committed", tone: "neutral" },
  follow_up: { label: "Followed up", tone: "neutral" },
  repeated: { label: "Promised again", tone: "warn" },
  progress: { label: "Progress", tone: "info" },
  deadline_changed: { label: "Deadline moved", tone: "warn" },
  fulfilled: { label: "Reported done", tone: "good" },
  blocked: { label: "Blocked", tone: "bad" },
};

function Meeting() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const me = useWorkspace();
  const toast = useToast();
  const inspector = useInspector();
  const { openAssistant } = useAppUI();
  const { data, error, mutate } = useApi<{ meeting: MeetingDetail }>(`/api/meetings/${id}`);
  const [analyzing, setAnalyzing] = React.useState(false);
  const [analyzeError, setAnalyzeError] = React.useState<unknown>(null);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [showTranscript, setShowTranscript] = React.useState(false);
  const m = data?.meeting;

  React.useEffect(() => {
    if (search.get("review") === "1" && m?.draft_analysis) document.getElementById("review")?.scrollIntoView({ behavior: "smooth" });
  }, [search, m?.draft_analysis]);

  const analyze = async () => {
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      await api(`/api/meetings/${id}/analyze`, { method: "POST" });
      await mutate();
      setTimeout(() => document.getElementById("review")?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch (e) {
      setAnalyzeError(e);
      mutate();
    } finally {
      setAnalyzing(false);
    }
  };

  const discard = async () => {
    await api(`/api/meetings/${id}`, { method: "PATCH", json: { discard_draft: true } });
    await mutate();
    toast("Analysis discarded");
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await api(`/api/meetings/${id}`, { method: "DELETE" });
      await refreshAll();
      toast("Meeting deleted");
      router.push("/app/meetings");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Delete failed", "error");
      setDeleting(false);
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-4xl">
        <BackLink />
        {error instanceof ApiError && error.status === 404 ? (
          <Card>
            <EmptyState icon={<FileText />} title="Meeting not found" description="It may have been deleted, or it belongs to another workspace." />
          </Card>
        ) : (
          <ErrorNote error={error} onRetry={() => mutate()} />
        )}
      </div>
    );
  }
  if (!m) return <MeetingSkeleton />;

  const pending = m.analysis_status !== "analyzed";
  const hasDraft = Boolean(m.draft_analysis);

  return (
    <div className="mx-auto max-w-5xl animate-fade-in">
      <BackLink />
      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3.5" />
            {formatDateTime(m.occurred_at)}
          </span>
          {m.duration_minutes ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" />
              {m.duration_minutes} min
            </span>
          ) : null}
          <span className="capitalize">· {m.meeting_type.replace(/_/g, " ")}</span>
          <ProjectTag project={m.project} />
          {m.is_sample && <SampleBadge />}
          {m.source === "audio" && (
            <Badge tone="outline">
              <FileAudio className="size-3" /> From audio
            </Badge>
          )}
        </div>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-[-0.02em]">{m.title}</h1>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => openAssistant(`What did we decide and commit to in "${m.title}"?`)}>
              <Sparkles /> Ask about this meeting
            </Button>
            {me?.capabilities.ai && m.transcript && !hasDraft && (
              <Button variant={pending ? "accent" : "secondary"} size="sm" onClick={analyze} loading={analyzing}>
                {pending ? <Sparkles /> : <RefreshCw />} {pending ? "Analyse transcript" : "Re-analyse"}
              </Button>
            )}
            <Button variant="ghost" size="icon-sm" aria-label="Delete meeting" onClick={() => setConfirmDelete(true)}>
              <Trash2 />
            </Button>
          </div>
        </div>
        {m.participants.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {m.participants.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface py-0.5 pl-0.5 pr-2 text-xs">
                <Avatar name={p.name} color={p.color} size={18} />
                {p.name}
              </span>
            ))}
          </div>
        )}
      </header>

      {analyzing && (
        <Card className="mb-5 flex items-center gap-3 p-4 text-[13px]">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-75" />
            <span className="relative inline-flex size-2.5 rounded-full bg-accent-line" />
          </span>
          Reading the transcript and comparing it with earlier commitments via Netlify AI Gateway. This takes 15–40 seconds.
        </Card>
      )}
      {analyzeError ? <ErrorNote className="mb-5" error={analyzeError} /> : null}
      {pending && !hasDraft && !analyzing && (
        <Card className="mb-5 p-4 text-[13px]">
          {m.analysis_status === "failed" ? "The last analysis attempt failed. " : "This transcript hasn’t been analysed yet. "}
          {me?.capabilities.ai
            ? "Run the analysis to extract decisions, commitments and tasks; you’ll review everything before it is saved."
            : "AI Gateway isn’t configured on this deployment, so analysis is unavailable. The transcript is saved and searchable."}
        </Card>
      )}

      {hasDraft && m.draft_analysis && (
        <section id="review" className="mb-8 scroll-mt-20">
          <AnalysisReview
            key={m.draft_analysis.generated_at}
            meetingId={m.id}
            draft={m.draft_analysis}
            onApplied={() => {
              mutate();
              router.replace(`/app/meetings/${m.id}`);
            }}
            onDiscard={discard}
          />
        </section>
      )}

      {!pending && (
        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <div className="min-w-0 space-y-5">
            {m.summary && (
              <Card className="p-5">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-ink-3">
                  <Sparkles className="size-3.5" /> Summary
                </div>
                <p className="text-[15px] leading-relaxed text-ink-2">{m.summary}</p>
                {m.topics.length > 0 && (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {m.topics.map((t, i) => (
                      <div key={i} className="rounded-lg bg-surface-2/70 p-3">
                        <div className="text-[13px] font-medium">{t.title}</div>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-3">{t.detail}</p>
                      </div>
                    ))}
                  </div>
                )}
                <AINote className="mt-3">
                  {m.is_sample ? "Sample analysis for the demo workspace." : `Generated via Netlify AI Gateway${m.ai_model ? ` (${m.ai_model})` : ""} and approved by a workspace member.`}
                </AINote>
              </Card>
            )}

            <Card id="decisions" className="scroll-mt-20">
              <CardHeader title="Decisions" icon={<Gavel />} description={plural(m.decisions.length, "decision")} />
              {m.decisions.length === 0 ? (
                <p className="border-t border-line px-4 py-4 text-[13px] text-ink-4">No decisions recorded.</p>
              ) : (
                <div className="divide-y divide-line border-t border-line">
                  {m.decisions.map((d) => (
                    <button key={d.id} onClick={() => inspector.open("decision", d.id)} className="block w-full px-4 py-3 text-left hover:bg-surface-2/60">
                      <div className="flex items-start gap-2">
                        <span className={cn("text-[13.5px] font-medium", d.status === "superseded" || d.status === "reversed" ? "text-ink-3 line-through" : "")}>{d.title}</span>
                        {d.status !== "active" && <Badge tone="warn" className="capitalize">{d.status}</Badge>}
                      </div>
                      {d.explanation && <p className="mt-1 text-xs leading-relaxed text-ink-3">{d.explanation}</p>}
                    </button>
                  ))}
                </div>
              )}
            </Card>

            <Card id="commitments" className="scroll-mt-20">
              <CardHeader title="Commitments made" icon={<Handshake />} description="Promises captured from this conversation" />
              {m.commitments.length === 0 ? (
                <p className="border-t border-line px-4 py-4 text-[13px] text-ink-4">No commitments recorded.</p>
              ) : (
                <div className="divide-y divide-line border-t border-line">
                  {m.commitments.map((c) => (
                    <button key={c.id} onClick={() => inspector.open("commitment", c.id)} className="block w-full px-4 py-3 text-left hover:bg-surface-2/60">
                      <div className="flex items-start gap-3">
                        {c.owner ? <Avatar name={c.owner.name} color={c.owner.color} size={22} /> : <span className="size-[22px] shrink-0 rounded-full border border-dashed border-line-strong" />}
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-medium">{c.normalized}</div>
                          <p className="mt-1 text-xs italic text-ink-3">“{c.original_statement}”</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-4">
                            <span>{c.owner?.name ?? "Unassigned"}</span>
                            <DueLabel date={c.due_date} done={c.status === "fulfilled"} />
                            {c.previous && <span>· builds on “{c.previous.normalized}”</span>}
                          </div>
                        </div>
                        <CommitmentStatusBadge status={c.effective_status} />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </Card>

            {m.follow_ups.length > 0 && (
              <Card>
                <CardHeader title="Updates on earlier commitments" icon={<History />} description="What this meeting said about promises from previous meetings" />
                <div className="divide-y divide-line border-t border-line">
                  {m.follow_ups.map(({ commitment: c, mention }) => {
                    const meta = FOLLOW_LABEL[mention.kind];
                    return (
                      <button key={mention.id} onClick={() => inspector.open("commitment", c.id)} className="block w-full px-4 py-3 text-left hover:bg-surface-2/60">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          <span className="text-[13.5px] font-medium">{c.normalized}</span>
                          <span className="text-xs text-ink-4">· {c.owner?.name ?? "Unassigned"} · first promised in {c.meeting.title}</span>
                        </div>
                        {mention.statement && <p className="mt-1 text-xs italic text-ink-3">“{mention.statement}”</p>}
                        {mention.kind === "deadline_changed" && (
                          <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-warn">
                            {formatDate(mention.previous_due_date)} <ArrowRight className="size-3" /> {formatDate(mention.new_due_date)}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </Card>
            )}

            <Card>
              <button className="flex w-full items-center justify-between px-4 py-3 text-left" onClick={() => setShowTranscript((v) => !v)} aria-expanded={showTranscript}>
                <span className="flex items-center gap-2 text-[13px] font-semibold">
                  <FileText className="size-4 text-ink-3" /> Transcript
                  {m.transcript && <span className="font-normal text-ink-4">{m.transcript.word_count.toLocaleString()} words</span>}
                </span>
                <span className="text-xs text-ink-3">{showTranscript ? "Hide" : "Show"}</span>
              </button>
              {showTranscript && m.transcript && <Transcript content={m.transcript.content} quotes={m.commitments.map((c) => c.original_statement)} />}
            </Card>
          </div>

          <aside className="space-y-5">
            <Card>
              <CardHeader title="Tasks" icon={<ListChecks />} />
              {m.tasks.length === 0 ? (
                <p className="border-t border-line px-4 py-4 text-[13px] text-ink-4">No tasks from this meeting.</p>
              ) : (
                <div className="divide-y divide-line border-t border-line">
                  {m.tasks.map((t) => (
                    <button key={t.id} onClick={() => inspector.open("task", t.id)} className="block w-full px-4 py-2.5 text-left hover:bg-surface-2/60">
                      <div className="flex items-start gap-2">
                        <PriorityMark priority={t.priority} />
                        <span className={cn("flex-1 text-[13px]", t.status === "completed" && "text-ink-4 line-through")}>{t.title}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 pl-5 text-xs text-ink-4">
                        <TaskStatusBadge status={t.status} overdue={t.is_overdue} />
                        <span className="truncate">{t.owner?.name ?? "Unassigned"}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </Card>
            {m.unresolved_questions.length > 0 && (
              <Card>
                <CardHeader title="Unresolved questions" icon={<MessageCircleQuestion />} />
                <ul className="space-y-2 border-t border-line px-4 py-3 text-[13px]">
                  {m.unresolved_questions.map((q, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-info" />
                      {q}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            <Card className="p-4 text-xs text-ink-3">
              <div className="mb-1 font-medium text-ink-2">Source</div>
              {m.source === "audio" ? `Transcribed from ${m.transcript?.audio_filename ?? "an audio upload"}. The audio file was not stored.` : m.source === "sample" ? "Sample transcript for the Acme Studio demo." : "Transcript pasted or uploaded by a workspace member."}
            </Card>
          </aside>
        </div>
      )}

      {pending && !hasDraft && m.transcript && (
        <Card>
          <div className="border-b border-line px-4 py-3 text-[13px] font-semibold">Transcript</div>
          <Transcript content={m.transcript.content} quotes={[]} />
        </Card>
      )}

      <Modal
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this meeting?"
        description="The transcript and every decision, commitment and task extracted from it will be permanently deleted. Follow-up notes it added to earlier commitments are removed too."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={remove} loading={deleting}>
              Delete meeting
            </Button>
          </>
        }
      >
        <p className="text-[13px] font-medium">{m.title}</p>
      </Modal>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/app/meetings" className="mb-3 inline-flex items-center gap-1 text-xs text-ink-3 hover:text-ink">
      <ArrowLeft className="size-3" /> Meetings
    </Link>
  );
}

/** Renders the transcript line by line, highlighting statements that became commitments. */
function Transcript({ content, quotes }: { content: string; quotes: string[] }) {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
  const keys = quotes.map(norm).filter((q) => q.length > 12);
  return (
    <div className="scrollbar-thin max-h-[560px] space-y-1.5 overflow-y-auto border-t border-line px-4 py-4 text-[13px] leading-relaxed">
      {content.split("\n").filter((l) => l.trim()).map((line, i) => {
        const match = line.match(/^([A-Z][\w .'-]{1,40}):\s*(.*)$/);
        const speaker = match?.[1];
        const text = match ? match[2] : line;
        const n = norm(text);
        const hit = n.length > 12 && keys.some((k) => n.includes(k) || k.includes(n.slice(0, Math.max(20, Math.floor(n.length * 0.8)))));
        return (
          <p key={i} className="flex gap-3">
            {speaker && <span className="w-28 shrink-0 truncate text-xs font-medium text-ink-3">{speaker}</span>}
            <span className={cn("text-ink-2", hit && "mark")}>{text}</span>
          </p>
        );
      })}
    </div>
  );
}

function MeetingSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-36 w-full rounded-xl" />
      <Skeleton className="h-60 w-full rounded-xl" />
    </div>
  );
}
