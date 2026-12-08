import Link from "next/link";
import {
  ArrowRight,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  Database,
  FileAudio,
  GitBranch,
  Gavel,
  ListChecks,
  Lock,
  MessagesSquare,
  Network,
  Repeat2,
  ScrollText,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { DemoButton, Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Landing() {
  return (
    <div className="min-h-screen bg-bg text-ink">
      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="MINUTA home">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-6 text-[13px] text-ink-3 md:flex">
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#commitments" className="hover:text-ink">Commitment Intelligence</a>
            <a href="#graph" className="hover:text-ink">Commitment Graph</a>
            <a href="#netlify" className="hover:text-ink">Platform</a>
            <a href="#privacy" className="hover:text-ink">Privacy</a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/start" className="hidden h-8 items-center rounded-md px-3 text-[13px] font-medium text-ink-2 hover:bg-surface-2 hover:text-ink sm:inline-flex">
              Start
            </Link>
            <DemoButton variant="primary" size="md">Explore the demo</DemoButton>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 [background-image:linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)] opacity-60" />
        <div className="relative mx-auto max-w-6xl px-5 pt-20 pb-16 md:pt-28">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-2 shadow-card">
              <span className="size-1.5 rounded-full bg-accent-line" />
              The AI operating system for meetings
            </div>
            <h1 className="font-serif text-[52px] leading-[1.02] tracking-[-0.01em] text-ink sm:text-[76px]">
              Meetings end.
              <br />
              <span className="italic">Accountability</span> <span className="mark-strong not-italic">doesn’t.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-ink-2">
              MINUTA turns conversations into decisions, tracks commitments across meetings, and helps teams follow through on the work that matters.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/start" className="inline-flex h-10 items-center gap-1.5 rounded-md bg-ink px-4 text-sm font-medium text-bg shadow-card hover:bg-ink/85">
                Start with MINUTA <ArrowRight className="size-4" />
              </Link>
              <DemoButton size="lg" variant="secondary">Explore the demo</DemoButton>
            </div>
            <p className="mt-4 text-xs text-ink-4">No sign-up. The demo opens a private sample workspace just for you.</p>
          </div>

          <HeroPreview />
        </div>
      </section>

      {/* Positioning */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2 md:items-center">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-ink-3">Not another notetaker</p>
            <h2 className="mt-3 font-serif text-4xl leading-tight">A meeting isn’t successful because it was recorded. It’s successful when its decisions produce results.</h2>
          </div>
          <div className="grid gap-3 text-sm">
            <Compare bad="Transcripts nobody re-reads" good="Decisions you can search and cite" />
            <Compare bad="Summaries that end with the meeting" good="Commitments tracked until they’re done" />
            <Compare bad="“Didn’t we already discuss this?”" good="Repeated discussions and slipped promises, surfaced" />
            <Compare bad="Starting every meeting from zero" good="Briefings built from everything you agreed before" />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <SectionTitle eyebrow="How it works" title="From conversation to outcome, in four steps." />
        <div className="mt-10 grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-4">
          {[
            { icon: <FileAudio />, title: "Capture", body: "Paste or upload a transcript, or upload a recording to transcribe. Add who was there and when." },
            { icon: <BrainCircuit />, title: "Extract", body: "AI identifies the summary, topics, decisions, commitments, owners, deadlines and open questions." },
            { icon: <ListChecks />, title: "Review & track", body: "You approve what’s saved. Commitments become living records with owners, deadlines and status." },
            { icon: <Repeat2 />, title: "Remember", body: "Next meeting, MINUTA recognises follow-ups, flags what slipped and briefs you before you walk in." },
          ].map((s, i) => (
            <div key={s.title} className="bg-surface p-6">
              <div className="flex items-center justify-between">
                <span className="flex size-8 items-center justify-center rounded-lg bg-surface-2 text-ink-2 [&_svg]:size-4">{s.icon}</span>
                <span className="font-mono text-xs text-ink-4">0{i + 1}</span>
              </div>
              <h3 className="mt-5 text-[15px] font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Commitment intelligence */}
      <section id="commitments" className="scroll-mt-20 border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <SectionTitle
            eyebrow="Commitment Intelligence"
            title="Every promise becomes a record. Every record gets followed up."
            body="When someone says “I’ll finish the landing page by Wednesday”, MINUTA captures who, what and when, links it to the meeting it came from, and keeps watching across the meetings that follow."
          />
          <div className="mt-12 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
            <div className="rounded-xl border border-line bg-bg p-5">
              <div className="mb-3 flex items-center gap-2 text-xs text-ink-3">
                <ScrollText className="size-3.5" /> Monday · Website Redesign Sync
              </div>
              <div className="space-y-2.5 font-mono text-[12.5px] leading-relaxed text-ink-2">
                <p><span className="text-ink-4">Marcus:</span> Staging is live as of yesterday.</p>
                <p><span className="text-ink-4">Sarah:</span> <span className="mark text-ink">I’ll finish the landing page redesign by Wednesday.</span></p>
                <p><span className="text-ink-4">Diego:</span> The landing page is what the campaign is waiting on.</p>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[
                  ["Commitment", "Finish landing page redesign"],
                  ["Owner", "Sarah Chen"],
                  ["Deadline", "Wednesday"],
                  ["Project", "Website Redesign"],
                  ["Source", "Monday’s meeting"],
                  ["Status", "Pending"],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-line bg-surface px-3 py-2">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-ink-4">{k}</div>
                    <div className="mt-0.5 truncate text-[12.5px] font-medium">{v}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-line bg-bg p-5">
              <div className="mb-4 text-xs font-medium text-ink-3">What happens next</div>
              <ol className="relative space-y-5 border-l border-line pl-5">
                <TimelineItem day="Monday" tone="neutral" title="Commitment recorded" body="Owner, deadline and source meeting saved to the workspace." />
                <TimelineItem day="Wednesday" tone="warn" title="Deadline arrives" body="No completion recorded. The commitment moves to Overdue." />
                <TimelineItem day="Friday" tone="bad" title="Follow-up meeting" body="“The landing page redesign was committed to in Monday’s meeting but has not been marked complete.”" />
                <TimelineItem day="Pattern" tone="accent" title="Repeated discussion detected" body="“Three meetings have discussed the website redesign without a recorded resolution.”" />
              </ol>
              <p className="mt-5 text-[11px] text-ink-4">Insights are AI-generated observations based on recorded meeting data, not independently verified facts.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Graph */}
      <section id="graph" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.3fr] lg:items-center">
          <SectionTitle
            eyebrow="Commitment Graph"
            title="See how decisions become commitments, and commitments become outcomes."
            body="An interactive map of your meetings, decisions, promises, owners and tasks, drawn from real relationships in your workspace. Click any node to open its source."
          />
          <GraphPreview />
        </div>
      </section>

      {/* Capabilities */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <SectionTitle eyebrow="Capabilities" title="Before, during and after every important meeting." />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: <Sparkles />, title: "Meeting intelligence", body: "Summaries, topics, decisions, commitments, action items and unresolved questions from every transcript." },
              { icon: <Gavel />, title: "Decision engine", body: "Every decision with its context, people and source. Ask “what did we decide about the launch?” and get cited answers." },
              { icon: <ListChecks />, title: "Action engine", body: "Turn discussion into tasks with owners, priorities and deadlines. Nothing is saved without your review." },
              { icon: <MessagesSquare />, title: "Meeting memory", body: "An assistant that answers from your stored history, cites its sources, and says so when it doesn’t know." },
              { icon: <CalendarClock />, title: "Pre-meeting briefings", body: "Outstanding commitments, past decisions, open questions and a suggested agenda before you start." },
              { icon: <TriangleAlert />, title: "Pattern detection", body: "Missed deadlines, repeated promises, unowned work and topics that keep returning without resolution." },
            ].map((c) => (
              <div key={c.title} className="rounded-xl border border-line bg-bg p-5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-surface text-ink-2 shadow-card [&_svg]:size-4">{c.icon}</span>
                <h3 className="mt-4 text-[15px] font-semibold">{c.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Netlify */}
      <section id="netlify" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <SectionTitle eyebrow="Platform" title="Intelligence and memory, built into the platform." />
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-6">
            <div className="flex items-center gap-2 text-sm font-semibold"><Network className="size-4" /> Netlify AI Gateway</div>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-3">
              Powers meeting analysis, structured decision and commitment extraction, follow-up detection, briefings, daily insights and the memory assistant. Every model call runs server-side in Netlify Functions; outputs are schema-validated before anything is saved.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-6">
            <div className="flex items-center gap-2 text-sm font-semibold"><Database className="size-4" /> Netlify Database</div>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-3">
              Postgres stores meetings, transcripts, people, decisions, commitments, their follow-up history, tasks, insights and conversations, so MINUTA can connect conversations across time. Every figure on the dashboard is computed from these records.
            </p>
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section id="privacy" className="scroll-mt-20 border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-[1fr_2fr]">
          <div className="flex items-center gap-2 text-sm font-semibold"><Lock className="size-4" /> How your meeting data is handled</div>
          <ul className="grid gap-3 text-[13px] leading-relaxed text-ink-3 sm:grid-cols-2">
            <li>Transcripts and records live in your workspace in Netlify Database. Access is checked on every request.</li>
            <li>AI runs server-side through Netlify AI Gateway. No API keys ever reach the browser.</li>
            <li>Only the records relevant to a question are sent to the model, never your whole history.</li>
            <li>Delete any meeting, or the whole workspace and everything in it, from Settings.</li>
            <li>AI suggestions are reviewed by you before they become decisions, commitments or tasks.</li>
            <li>MINUTA records what your team reports. It does not independently verify that work was completed.</li>
          </ul>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 py-24 text-center">
        <h2 className="font-serif text-5xl leading-tight">Every conversation. Every commitment.<br className="hidden sm:block" /> <span className="italic">Every outcome.</span></h2>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/start" className="inline-flex h-10 items-center gap-1.5 rounded-md bg-ink px-4 text-sm font-medium text-bg shadow-card hover:bg-ink/85">
            Start with MINUTA <ArrowRight className="size-4" />
          </Link>
          <DemoButton size="lg" variant="secondary">Explore the demo</DemoButton>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-6 text-xs text-ink-4 sm:flex-row">
          <Logo size={18} />
          <span>Built for Netlify Unwrapped 2026 · Work Tools · Powered by Netlify AI Gateway & Netlify Database</span>
        </div>
      </footer>
    </div>
  );
}

function SectionTitle({ eyebrow, title, body }: { eyebrow: string; title: string; body?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-ink-3">{eyebrow}</p>
      <h2 className="mt-3 font-serif text-4xl leading-[1.08]">{title}</h2>
      {body && <p className="mt-4 text-[15px] leading-relaxed text-ink-3">{body}</p>}
    </div>
  );
}

function Compare({ bad, good }: { bad: string; good: string }) {
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-line">
      <div className="bg-bg px-4 py-3 text-ink-4 line-through decoration-ink-4/50">{bad}</div>
      <div className="flex items-center gap-2 px-4 py-3 font-medium"><CheckCircle2 className="size-4 shrink-0 text-good" />{good}</div>
    </div>
  );
}

function TimelineItem({ day, title, body, tone }: { day: string; title: string; body: string; tone: "neutral" | "warn" | "bad" | "accent" }) {
  const dot = { neutral: "bg-ink-3", warn: "bg-warn", bad: "bg-bad", accent: "bg-accent-line" }[tone];
  return (
    <li className="relative">
      <span className={`absolute -left-[25px] top-1 size-2.5 rounded-full ring-4 ring-bg ${dot}`} />
      <div className="text-[11px] font-medium uppercase tracking-wider text-ink-4">{day}</div>
      <div className="mt-0.5 text-[13.5px] font-semibold">{title}</div>
      <p className="mt-0.5 text-[13px] leading-relaxed text-ink-3">{body}</p>
    </li>
  );
}

/** Static product illustration for the landing page (the live app is one click away). */
function HeroPreview() {
  const rows = [
    { who: "Marcus Bell", c: "#3e63dd", what: "Deliver clickable prototype to Northwind", status: "Overdue", tone: "bg-bad-soft text-bad", due: "4 days overdue" },
    { who: "Sarah Chen", c: "#e5484d", what: "Finish the landing page redesign", status: "Moved twice", tone: "bg-warn-soft text-warn", due: "Due Thursday" },
    { who: "Diego Alvarez", c: "#8e4ec6", what: "Bring a pricing proposal for new tiers", status: "Open", tone: "bg-surface-2 text-ink-2", due: "Due tomorrow" },
    { who: "Tom Becker", c: "#0d9488", what: "Migrate navigation components to Atlas", status: "Fulfilled", tone: "bg-good-soft text-good", due: "Done" },
  ];
  return (
    <div className="relative mx-auto mt-16 max-w-5xl">
      <div className="rounded-2xl border border-line bg-surface p-2 shadow-pop">
        <div className="flex items-center gap-1.5 px-2 pb-2">
          <span className="size-2.5 rounded-full bg-surface-3" />
          <span className="size-2.5 rounded-full bg-surface-3" />
          <span className="size-2.5 rounded-full bg-surface-3" />
          <span className="ml-3 text-[11px] text-ink-4">minuta · Overview</span>
        </div>
        <div className="grid gap-2 rounded-xl border border-line bg-bg p-3 md:grid-cols-[1.35fr_1fr]">
          <div className="rounded-lg border border-line bg-surface p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-3"><Sparkles className="size-3.5" /> Daily briefing</div>
            <p className="mt-2 font-serif text-[22px] leading-snug">
              Good morning. You have <span className="mark">8 active commitments</span>, 2 due this week and <span className="mark">2 overdue</span>. The website redesign has appeared in your last three meetings without a recorded resolution.
            </p>
            <div className="mt-4 divide-y divide-line rounded-lg border border-line">
              {rows.map((r) => (
                <div key={r.what} className="flex items-center gap-3 px-3 py-2 text-[12.5px]">
                  <span className="flex size-5 items-center justify-center rounded-full text-[9px] font-semibold text-white" style={{ background: r.c }}>
                    {r.who.split(" ").map((p) => p[0]).join("")}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{r.what}</span>
                  <span className="hidden text-ink-4 sm:inline">{r.due}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-medium ${r.tone}`}>{r.status}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            <div className="grid grid-cols-2 gap-2">
              {[
                ["Follow-through", "71%"],
                ["Overdue", "2"],
                ["Decisions", "7"],
                ["Missed deadlines", "2"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-line bg-surface p-3">
                  <div className="text-[11px] text-ink-3">{k}</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">{v}</div>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-line bg-surface p-3">
              <div className="flex items-center gap-2 text-xs font-medium text-ink-3"><GitBranch className="size-3.5" /> Pattern detected</div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-2">“Finish the landing page redesign” was re-committed twice after missing its original Wednesday deadline.</p>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] text-ink-4">Illustration of the overview. The demo workspace shows the real, working product with sample data.</p>
    </div>
  );
}

function GraphPreview() {
  const nodes = [
    { x: 20, y: 40, w: 150, label: "Monday meeting", kind: "Meeting", tone: "border-line" },
    { x: 220, y: 10, w: 170, label: "Redesign the website", kind: "Decision", tone: "border-info/40" },
    { x: 220, y: 110, w: 170, label: "Complete landing page", kind: "Commitment", tone: "border-accent-line" },
    { x: 440, y: 60, w: 120, label: "Sarah · Wed", kind: "Owner", tone: "border-line" },
    { x: 440, y: 160, w: 140, label: "Overdue", kind: "Status", tone: "border-bad/50" },
    { x: 220, y: 210, w: 170, label: "Friday follow-up", kind: "Meeting", tone: "border-line" },
  ];
  const edges = [
    [0, 1], [1, 2], [2, 3], [2, 4], [2, 5],
  ];
  return (
    <div className="relative h-[290px] overflow-hidden rounded-xl border border-line bg-surface [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px]">
      <svg className="absolute inset-0 h-full w-full" aria-hidden>
        {edges.map(([a, b]) => {
          const A = nodes[a];
          const B = nodes[b];
          const x1 = A.x + A.w + 10, y1 = A.y + 32, x2 = B.x + 10, y2 = B.y + 32;
          const back = x2 < x1;
          return (
            <path
              key={`${a}-${b}`}
              d={back ? `M ${A.x + 95} ${A.y + 58} C ${A.x + 95} ${B.y}, ${B.x + 95} ${A.y + 80}, ${B.x + 95} ${B.y + 6}` : `M ${x1} ${y1} C ${x1 + 30} ${y1}, ${x2 - 30} ${y2}, ${x2} ${y2}`}
              fill="none"
              stroke={b === 4 || b === 5 ? "var(--bad)" : "var(--border-strong)"}
              strokeDasharray={b === 5 ? "4 4" : undefined}
              strokeWidth="1.5"
            />
          );
        })}
      </svg>
      {nodes.map((n) => (
        <div key={n.label} className={`absolute rounded-lg border bg-surface px-3 py-2 shadow-card ${n.tone}`} style={{ left: n.x + 10, top: n.y + 12, width: n.w }}>
          <div className="text-[9.5px] font-medium uppercase tracking-wider text-ink-4">{n.kind}</div>
          <div className="truncate text-[12px] font-medium">{n.label}</div>
        </div>
      ))}
    </div>
  );
}
