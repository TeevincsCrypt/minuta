"use client";
import * as React from "react";
import Link from "next/link";
import { AlertTriangle, CalendarClock, Gavel, Handshake, HelpCircle, ListOrdered, Repeat2 } from "lucide-react";
import { AINote, Card } from "./ui";
import { useInspector } from "./inspector";
import { cn, formatDateTime } from "@/lib/utils";

type Item = { text: string; ref: string | null };
export type MeetingBriefing = {
  id: string;
  title: string;
  headline: string;
  outstanding_commitments: Item[];
  previous_decisions: Item[];
  unresolved_questions: Item[];
  approaching_deadlines: Item[];
  follow_ups: Item[];
  agenda: { item: string; reason: string; minutes: number; ref: string | null }[];
  sources: Record<string, { type: string; id: string; label: string }>;
  model: string;
  generated_at: string;
};

function RefChip({ refId, sources }: { refId: string | null; sources: MeetingBriefing["sources"] }) {
  const inspector = useInspector();
  if (!refId || !sources[refId]) return null;
  const s = sources[refId];
  const cls = "ml-1.5 inline-flex max-w-[200px] items-center truncate rounded bg-surface-2 px-1.5 py-px align-middle text-[10.5px] text-ink-3 hover:bg-surface-3 hover:text-ink";
  if (s.type === "meeting")
    return (
      <Link href={`/app/meetings/${s.id}`} className={cls} title={s.label}>
        {refId} · {s.label}
      </Link>
    );
  if (s.type === "commitment" || s.type === "decision" || s.type === "task")
    return (
      <button className={cls} title={s.label} onClick={() => inspector.open(s.type as "commitment", s.id)}>
        {refId} · {s.label}
      </button>
    );
  return <span className={cls}>{refId}</span>;
}

function Block({ title, icon, items, sources, tone }: { title: string; icon: React.ReactNode; items: Item[]; sources: MeetingBriefing["sources"]; tone?: string }) {
  return (
    <Card className="p-4">
      <h3 className={cn("mb-2.5 flex items-center gap-2 text-[13px] font-semibold [&_svg]:size-4", tone)}>
        {icon}
        {title}
        <span className="font-normal text-ink-4">{items.length}</span>
      </h3>
      {items.length === 0 ? (
        <p className="text-[13px] text-ink-4">Nothing in the record.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((it, i) => (
            <li key={i} className="flex gap-2 text-[13px] leading-relaxed text-ink-2">
              <span className="mt-2 size-1 shrink-0 rounded-full bg-ink-4" />
              <span>
                {it.text}
                <RefChip refId={it.ref} sources={sources} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function BriefingView({ b }: { b: MeetingBriefing }) {
  const total = b.agenda.reduce((s, a) => s + (a.minutes || 0), 0);
  return (
    <div className="space-y-5">
      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-20 -top-20 size-56 rounded-full bg-accent/25 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-2 text-xs text-ink-3">
            <CalendarClock className="size-3.5" /> Briefing · prepared {formatDateTime(b.generated_at)}
          </div>
          <h1 className="mt-2 font-display text-[30px] font-extrabold leading-tight tracking-[-0.02em]">{b.title}</h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-2">{b.headline}</p>
          <AINote className="mt-3">Prepared via Netlify AI Gateway ({b.model}) from your recorded meetings only. Chips link to the source records.</AINote>
        </div>
      </Card>

      {b.agenda.length > 0 && (
        <Card>
          <div className="flex items-center gap-2 border-b border-line px-4 py-3 text-[13px] font-semibold">
            <ListOrdered className="size-4" /> Suggested agenda
            <span className="ml-auto text-xs font-normal tabular-nums text-ink-4">{total} min</span>
          </div>
          <ol className="divide-y divide-line">
            {b.agenda.map((a, i) => (
              <li key={i} className="flex gap-4 px-4 py-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-accent text-[11px] font-bold text-accent-ink">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-medium">
                    {a.item}
                    <RefChip refId={a.ref} sources={b.sources} />
                  </div>
                  <p className="mt-0.5 text-xs text-ink-3">{a.reason}</p>
                </div>
                <span className="shrink-0 text-xs tabular-nums text-ink-4">{a.minutes} min</span>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Block title="Outstanding commitments" icon={<Handshake />} items={b.outstanding_commitments} sources={b.sources} />
        <Block title="Approaching deadlines" icon={<AlertTriangle />} items={b.approaching_deadlines} sources={b.sources} tone="text-warn" />
        <Block title="Topics needing follow-up" icon={<Repeat2 />} items={b.follow_ups} sources={b.sources} />
        <Block title="Previous decisions" icon={<Gavel />} items={b.previous_decisions} sources={b.sources} />
        <Block title="Unresolved questions" icon={<HelpCircle />} items={b.unresolved_questions} sources={b.sources} />
      </div>
    </div>
  );
}
