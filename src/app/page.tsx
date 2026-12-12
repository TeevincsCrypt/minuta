import Link from "next/link";
import {
  BrainCircuit,
  CalendarClock,
  Check,
  CheckCircle2,
  Database,
  FileAudio,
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
import { DemoButton, Logo, LogoMark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { getSessionUser } from "@/lib/server/session";

const NAV = [
  { href: "#how", label: "How it works" },
  { href: "#commitments", label: "Commitments" },
  { href: "#graph", label: "Graph" },
  { href: "#privacy", label: "Privacy" },
  { href: "/whitepaper", label: "Whitepaper" },
];

/** The landing page adapts its links to whether this browser is signed in to an account. */
export default async function Landing() {
  const user = await getSessionUser();
  const account = user && !user.is_guest;
  return (
    <div className="min-h-screen bg-bg text-ink">
      <Hero account={!!account} />

      {/* Positioning */}
      <section className="mx-auto max-w-6xl px-5 py-24">
        <div className="grid gap-10 md:grid-cols-2 md:items-center">
          <div>
            <Eyebrow>Not another notetaker</Eyebrow>
            <h2 className="mt-4 font-display text-[34px] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-[42px]">
              A meeting isn’t successful because it was recorded. It’s successful when its decisions produce results.
            </h2>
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
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-24">
        <SectionTitle eyebrow="How it works" title="From conversation to outcome, in four steps." center />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: <FileAudio />, title: "Capture", body: "Paste or upload a transcript, or upload a recording to transcribe. Add who was there and when." },
            { icon: <BrainCircuit />, title: "Extract", body: "AI identifies the summary, topics, decisions, commitments, owners, deadlines and open questions." },
            { icon: <ListChecks />, title: "Review & track", body: "You approve what’s saved. Commitments become living records with owners, deadlines and status." },
            { icon: <Repeat2 />, title: "Remember", body: "Next meeting, MINUTA recognises follow-ups, flags what slipped and briefs you before you walk in." },
          ].map((s, i) => (
            <div key={s.title} className="rounded-3xl border border-line bg-surface p-6 shadow-card">
              <div className="flex items-center justify-between">
                <span className="clay-soft flex size-11 items-center justify-center rounded-2xl text-accent-text [&_svg]:size-5">{s.icon}</span>
                <span className="rounded-full bg-surface-2 px-2.5 py-1 font-mono text-[11px] font-medium text-ink-3">0{i + 1}</span>
              </div>
              <h3 className="mt-6 font-display text-lg font-bold tracking-tight">{s.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Commitment intelligence */}
      <section id="commitments" className="scroll-mt-20 px-2 sm:px-3">
        <div className="rounded-[32px] bg-surface-2/70 sm:rounded-[40px]">
          <div className="mx-auto max-w-6xl px-5 py-24">
            <SectionTitle
              eyebrow="Commitment Intelligence"
              title="Every promise becomes a record. Every record gets followed up."
              body="When someone says “I’ll finish the landing page by Wednesday”, MINUTA captures who, what and when, links it to the meeting it came from, and keeps watching across the meetings that follow."
            />
            <div className="mt-12 grid gap-5 lg:grid-cols-[1.1fr_1fr]">
              <div className="rounded-3xl border border-line bg-surface p-6 shadow-card">
                <div className="mb-4 flex items-center gap-2 text-xs font-medium text-ink-3">
                  <ScrollText className="size-3.5" /> Monday · Website Redesign Sync
                </div>
                <div className="space-y-2.5 font-mono text-[12.5px] leading-relaxed text-ink-2">
                  <p><span className="text-ink-4">Marcus:</span> Staging is live as of yesterday.</p>
                  <p><span className="text-ink-4">Sarah:</span> <span className="mark text-ink">I’ll finish the landing page redesign by Wednesday.</span></p>
                  <p><span className="text-ink-4">Diego:</span> The landing page is what the campaign is waiting on.</p>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    ["Commitment", "Finish landing page redesign"],
                    ["Owner", "Sarah Chen"],
                    ["Deadline", "Wednesday"],
                    ["Project", "Website Redesign"],
                    ["Source", "Monday’s meeting"],
                    ["Status", "Pending"],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-2xl border border-line bg-bg px-3 py-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-4">{k}</div>
                      <div className="mt-0.5 truncate text-[12.5px] font-semibold">{v}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-3xl border border-line bg-surface p-6 shadow-card">
                <div className="mb-5 text-xs font-medium text-ink-3">What happens next</div>
                <ol className="relative space-y-5 border-l-2 border-line pl-5">
                  <TimelineItem day="Monday" tone="neutral" title="Commitment recorded" body="Owner, deadline and source meeting saved to the workspace." />
                  <TimelineItem day="Wednesday" tone="warn" title="Deadline arrives" body="No completion recorded. The commitment moves to Overdue." />
                  <TimelineItem day="Friday" tone="bad" title="Follow-up meeting" body="“The landing page redesign was committed to in Monday’s meeting but has not been marked complete.”" />
                  <TimelineItem day="Pattern" tone="accent" title="Repeated discussion detected" body="“Three meetings have discussed the website redesign without a recorded resolution.”" />
                </ol>
                <p className="mt-5 text-[11px] text-ink-4">Insights are AI-generated observations based on recorded meeting data, not independently verified facts.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Graph */}
      <section id="graph" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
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
      <section className="mx-auto max-w-6xl px-5 pb-24">
        <SectionTitle eyebrow="Capabilities" title="Before, during and after every important meeting." center />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: <Sparkles />, title: "Meeting intelligence", body: "Summaries, topics, decisions, commitments, action items and unresolved questions from every transcript." },
            { icon: <Gavel />, title: "Decision engine", body: "Every decision with its context, people and source. Ask “what did we decide about the launch?” and get cited answers." },
            { icon: <ListChecks />, title: "Action engine", body: "Turn discussion into tasks with owners, priorities and deadlines. Nothing is saved without your review." },
            { icon: <MessagesSquare />, title: "Meeting memory", body: "An assistant that answers from your stored history, cites its sources, and says so when it doesn’t know." },
            { icon: <CalendarClock />, title: "Pre-meeting briefings", body: "Outstanding commitments, past decisions, open questions and a suggested agenda before you start." },
            { icon: <TriangleAlert />, title: "Pattern detection", body: "Missed deadlines, repeated promises, unowned work and topics that keep returning without resolution." },
          ].map((c) => (
            <div key={c.title} className="group rounded-3xl border border-line bg-surface p-6 shadow-card transition-transform hover:-translate-y-1">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-accent-soft text-accent-text transition-colors group-hover:bg-accent group-hover:text-accent-ink [&_svg]:size-5">{c.icon}</span>
              <h3 className="mt-5 font-display text-lg font-bold tracking-tight">{c.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">{c.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Netlify */}
      <section id="netlify" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-24">
        <SectionTitle eyebrow="Platform" title="Intelligence and memory, built into the platform." />
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="clay rounded-3xl p-7 text-white">
            <div className="flex items-center gap-2.5 font-display text-lg font-bold">
              <span className="flex size-9 items-center justify-center rounded-xl bg-white/20"><Network className="size-4.5" /></span>
              Netlify AI Gateway
            </div>
            <p className="mt-3 text-[13.5px] leading-relaxed text-white/85">
              Powers meeting analysis, structured decision and commitment extraction, follow-up detection, briefings, daily insights and the memory assistant. Every model call runs server-side in Netlify Functions; outputs are schema-validated before anything is saved.
            </p>
          </div>
          <div className="rounded-3xl border border-line bg-surface p-7 shadow-card">
            <div className="flex items-center gap-2.5 font-display text-lg font-bold">
              <span className="flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent-text"><Database className="size-4.5" /></span>
              Netlify Database
            </div>
            <p className="mt-3 text-[13.5px] leading-relaxed text-ink-3">
              Postgres stores meetings, transcripts, people, decisions, commitments, their follow-up history, tasks, insights and conversations, so MINUTA can connect conversations across time. Every figure on the dashboard is computed from these records.
            </p>
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section id="privacy" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-24">
        <div className="grid gap-8 rounded-3xl border border-line bg-surface p-7 shadow-card md:grid-cols-[1fr_2fr] sm:p-9">
          <div>
            <span className="flex size-11 items-center justify-center rounded-2xl bg-accent-soft text-accent-text"><Lock className="size-5" /></span>
            <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight">How your meeting data is handled</h2>
          </div>
          <ul className="grid gap-x-6 gap-y-3 text-[13.5px] leading-relaxed text-ink-3 sm:grid-cols-2">
            {[
              "Transcripts and records live in your workspace in Netlify Database. Access is checked on every request.",
              "AI runs server-side through Netlify AI Gateway. No API keys ever reach the browser.",
              "Only the records relevant to a question are sent to the model, never your whole history.",
              "Delete any meeting, or the whole workspace and everything in it, from Settings.",
              "AI suggestions are reviewed by you before they become decisions, commitments or tasks.",
              "MINUTA records what your team reports. It does not independently verify that work was completed.",
            ].map((t) => (
              <li key={t} className="flex gap-2.5">
                <Check className="mt-1 size-3.5 shrink-0 text-accent-text" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* CTA */}
      <section className="px-2 pb-2 sm:px-3 sm:pb-3">
        <div className="clay relative overflow-hidden rounded-[32px] px-5 py-20 text-center text-white sm:rounded-[40px] sm:py-28">
          <Arcs className="text-white/15" />
          <LogoMark size={64} color="#ffffff" className="relative mx-auto" />
          <h2 className="relative mx-auto mt-6 max-w-5xl font-display text-[38px] font-extrabold leading-[1.02] tracking-[-0.04em] sm:text-[60px]">
            Every conversation. Every commitment. Every outcome.
          </h2>
          <div className="relative mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <DemoButton size="lg" variant="secondary" withArrow className="border-0 bg-white text-[#5c0498] hover:bg-white/90">
              Explore the demo
            </DemoButton>
            <Link href={account ? "/app" : "/signup"} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-white/15 px-5 text-sm font-semibold text-white ring-1 ring-inset ring-white/30 hover:bg-white/25">
              {account ? "Open your workspace" : "Create a free account"}
            </Link>
          </div>
          <p className="relative mt-4 text-xs text-white/70">The demo needs no account. It opens a private sample workspace just for you.</p>
        </div>
        <footer className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-7 text-xs text-ink-4 sm:flex-row">
          <Logo size={22} />
          <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <Link href="/whitepaper" className="font-semibold text-ink-2 hover:text-ink">
              Whitepaper
            </Link>
            <span>Built for Netlify Unwrapped 2026 · Work Tools · Powered by Netlify AI Gateway & Netlify Database</span>
          </span>
        </footer>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------------------------

function Hero({ account }: { account: boolean }) {
  return (
    <div className="p-2 sm:p-3">
      <section className="hero-bg relative overflow-hidden rounded-[28px] border border-white/80 sm:rounded-[40px] dark:border-line">
        <Arcs className="text-white dark:text-white/10" />

        {/* Nav */}
        <header className="relative z-20 grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-4 sm:px-7 sm:py-5 md:grid-cols-[1fr_auto_1fr]">
          <Link href="/" aria-label="MINUTA home" className="justify-self-start">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1.5 md:flex" aria-label="Sections">
            {NAV.map((n) => (
              <a
                key={n.href}
                href={n.href}
                className="inline-flex h-8 items-center rounded-full border border-white bg-white/75 px-4 text-[13px] font-medium text-ink-2 shadow-[0_1px_2px_rgb(60_20_110/0.06)] backdrop-blur transition-colors hover:text-ink dark:border-line dark:bg-surface/60"
              >
                {n.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center justify-self-end gap-1 sm:gap-2">
            <ThemeToggle />
            {account ? (
              <Link href="/app" className="inline-flex h-9 items-center rounded-full bg-accent px-4 text-[13px] font-semibold text-accent-ink shadow-[0_6px_16px_-6px_rgb(92_4_152/0.55)] hover:brightness-110">
                Open app
              </Link>
            ) : (
              <>
                <Link href="/login" className="hidden h-9 items-center px-3 text-[13px] font-semibold text-ink-2 hover:text-ink sm:inline-flex">
                  Log in
                </Link>
                <Link href="/signup" className="hidden h-9 items-center rounded-full border border-white bg-white/80 px-4 text-[13px] font-semibold text-ink shadow-card hover:bg-white lg:inline-flex dark:border-line dark:bg-surface">
                  Sign up
                </Link>
                <DemoButton variant="primary" size="md" className="h-9">
                  Explore the demo
                </DemoButton>
              </>
            )}
          </div>
        </header>

        {/* Floating objects */}
        <div aria-hidden className="pointer-events-none absolute inset-0 z-0 hidden lg:block">
          <div className="float-slow absolute left-[4%] top-[47%] [--r:-10deg] xl:left-[7%]">
            <div className="clay-soft flex items-center gap-2.5 rounded-[22px] py-3 pl-3 pr-5">
              <span className="flex size-9 items-center justify-center rounded-full bg-good text-white shadow-[inset_0_-3px_6px_rgb(0_0_0/0.2)]">
                <Check className="size-5" strokeWidth={3} />
              </span>
              <span className="text-left">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-accent-text/70">Fulfilled</span>
                <span className="block font-display text-sm font-bold text-[#3a0761] dark:text-white">Landing page shipped</span>
              </span>
            </div>
          </div>
          <div className="float-fast absolute right-[9%] top-[13%] [--r:12deg]">
            <Sparkle />
          </div>
          <div className="float-med absolute -right-10 bottom-[-40px] [--r:-8deg] xl:right-[2%]">
            <div className="clay flex size-[260px] items-center justify-center rounded-[64px]">
              <LogoMark size={170} color="#ffffff" className="drop-shadow-[0_6px_10px_rgb(40_0_80/0.35)]" />
            </div>
          </div>
          <div className="float-slow absolute bottom-[26%] right-[25%] [--r:6deg] xl:right-[24%]">
            <div className="flex items-center gap-2 rounded-full border border-white bg-white/85 px-3.5 py-2 text-[12px] font-semibold text-ink-2 shadow-pop backdrop-blur dark:border-line dark:bg-surface/80">
              <span className="size-2 rounded-full bg-warn" /> Deadline moved twice
            </div>
          </div>
        </div>

        {/* Headline */}
        <div className="relative z-10 px-4 pt-10 text-center sm:pt-14 lg:pt-16">
          <h1 className="mx-auto font-display text-[46px] font-extrabold leading-[0.98] tracking-[-0.045em] text-ink sm:text-[76px] lg:text-[100px]">
            Meetings end.
            <br />
            <span className="inline-flex items-center gap-3 sm:gap-5">
              <PeopleChips />
              Accountability
            </span>
            <br />
            doesn’t.
          </h1>
        </div>

        {/* Lower band: copy + CTA, the device, room for the mascot */}
        <div className="relative z-10 mx-auto mt-10 grid max-w-6xl items-end gap-10 px-5 lg:mt-6 lg:grid-cols-[1fr_auto_1fr]">
          <div className="mx-auto max-w-[300px] pb-2 text-center lg:mx-0 lg:mb-20 lg:justify-self-start lg:text-left">
            <p className="text-[15px] leading-relaxed text-ink-2">
              MINUTA turns conversations into decisions, tracks every commitment across meetings, and makes sure your team follows through.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
              <DemoButton variant="dark" size="lg" withArrow>
                Try the demo
              </DemoButton>
              <Link href={account ? "/app" : "/signup"} className="inline-flex h-11 items-center rounded-full border border-white bg-white/80 px-5 text-sm font-semibold text-ink shadow-card hover:bg-white dark:border-line dark:bg-surface">
                {account ? "Open app" : "Sign up free"}
              </Link>
            </div>
            <p className="mt-3 text-xs text-ink-4">The demo needs no account · a private sample workspace</p>
          </div>
          <Device />
          <div className="hidden lg:block" />
        </div>
      </section>
    </div>
  );
}

function PeopleChips() {
  const chip = "flex size-[44px] items-center justify-center rounded-full border-[3px] border-white text-[13px] font-bold tracking-normal text-white shadow-[0_8px_18px_-6px_rgb(60_20_110/0.4)] sm:size-[64px] sm:border-4 sm:text-lg lg:size-[76px] lg:text-xl dark:border-surface";
  return (
    <span className="hidden items-center sm:inline-flex" aria-hidden>
      <span className={chip} style={{ background: "linear-gradient(150deg,#ff7a8a,#e5484d)" }}>SC</span>
      <span className={`${chip} -ml-3 bg-white dark:bg-surface`}>
        <LogoMark size={40} />
      </span>
      <span className={`${chip} -ml-3`} style={{ background: "linear-gradient(150deg,#6e8cff,#3e63dd)" }}>MB</span>
    </span>
  );
}

/** Product illustration: a commitment captured from a meeting, as it appears in MINUTA. */
function Device() {
  return (
    <div className="relative mx-auto h-[380px] w-[310px] overflow-hidden sm:h-[420px] sm:w-[330px]" aria-label="Illustration: MINUTA captures a promise made in a meeting">
      <div className="absolute inset-x-0 top-0 h-[480px] rounded-[44px] border-[7px] border-white bg-gradient-to-b from-[#f6ebff] to-[#e4cdf8] p-4 shadow-pop dark:border-surface-3 dark:from-[#2a1840] dark:to-[#1d1230]">
        <div className="flex items-center justify-between px-2 pt-1 text-[12px] font-semibold text-ink">
          <span>Mon 9:41</span>
          <span className="h-5 w-20 rounded-full bg-ink/90" />
          <span className="flex gap-0.5">
            <span className="h-2.5 w-1 rounded-sm bg-ink" />
            <span className="h-2.5 w-1 rounded-sm bg-ink" />
            <span className="h-2.5 w-1 rounded-sm bg-ink/40" />
          </span>
        </div>
        <div className="mt-6 flex justify-center">
          <div className="clay flex size-[70px] items-center justify-center rounded-[22px]">
            <LogoMark size={46} color="#ffffff" />
          </div>
        </div>
        <div className="mt-6 rounded-[26px] bg-white p-5 text-left shadow-[0_16px_30px_-18px_rgb(60_20_110/0.5)] dark:bg-surface">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-accent px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wider text-accent-ink">Promise detected</span>
            <Sparkles className="size-4 text-accent-text" />
          </div>
          <p className="mt-3 font-display text-[23px] font-extrabold leading-[1.18] tracking-[-0.02em] text-ink">
            “I’ll finish the <span className="promise-underline">landing page</span> by <span className="promise-underline">Wednesday</span>.”
          </p>
          <p className="mt-3 text-[12px] text-ink-3">Sarah Chen · Website Redesign Sync</p>
        </div>
        <div className="mt-3 flex items-center gap-3 rounded-[22px] bg-white/80 p-3.5 text-left dark:bg-surface/80">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-text">
            <CalendarClock className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-[12.5px] font-semibold text-ink">Tracked until it’s done</span>
            <span className="block text-[11.5px] text-ink-3">Owner Sarah · Due Wednesday</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function Sparkle() {
  return (
    <svg width="110" height="110" viewBox="0 0 100 100" className="drop-shadow-[0_18px_24px_rgb(92_4_152/0.35)]">
      <defs>
        <linearGradient id="sparkle-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d8b4fe" />
          <stop offset="0.55" stopColor="#a855f7" />
          <stop offset="1" stopColor="#6d10b5" />
        </linearGradient>
        <radialGradient id="sparkle-shine" cx="0.35" cy="0.3" r="0.4">
          <stop offset="0" stopColor="#fff" stopOpacity="0.8" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M50 4C54 34 66 46 96 50C66 54 54 66 50 96C46 66 34 54 4 50C34 46 46 34 50 4Z" fill="url(#sparkle-fill)" stroke="url(#sparkle-fill)" strokeWidth="6" strokeLinejoin="round" />
      <path d="M50 4C54 34 66 46 96 50C66 54 54 66 50 96C46 66 34 54 4 50C34 46 46 34 50 4Z" fill="url(#sparkle-shine)" />
    </svg>
  );
}

/** Large, thin sweeping curves behind the hero and CTA. */
function Arcs({ className }: { className?: string }) {
  return (
    <svg aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className ?? ""}`} viewBox="0 0 1200 800" preserveAspectRatio="none" fill="none">
      <path d="M-80 520 C 180 140, 620 60, 900 260 S 1300 620, 1320 300" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      <path d="M-60 760 C 260 560, 520 700, 760 520 S 1120 180, 1300 120" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <path d="M200 -40 C 120 200, 300 420, 160 860" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// ---------------------------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------------------------

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-accent-soft px-3 text-xs font-semibold text-accent-text">
      <span className="size-1.5 rounded-full bg-accent-line" />
      {children}
    </span>
  );
}

function SectionTitle({ eyebrow, title, body, center }: { eyebrow: string; title: string; body?: string; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-4 font-display text-[34px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[44px]">{title}</h2>
      {body && <p className="mt-4 text-[15px] leading-relaxed text-ink-3">{body}</p>}
    </div>
  );
}

function Compare({ bad, good }: { bad: string; good: string }) {
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <div className="bg-surface-2/60 px-4 py-3.5 text-ink-4 line-through decoration-ink-4/50">{bad}</div>
      <div className="flex items-center gap-2 px-4 py-3.5 font-semibold">
        <CheckCircle2 className="size-4 shrink-0 text-accent-text" />
        {good}
      </div>
    </div>
  );
}

function TimelineItem({ day, title, body, tone }: { day: string; title: string; body: string; tone: "neutral" | "warn" | "bad" | "accent" }) {
  const dot = { neutral: "bg-ink-3", warn: "bg-warn", bad: "bg-bad", accent: "bg-accent" }[tone];
  return (
    <li className="relative">
      <span className={`absolute -left-[27px] top-1 size-3 rounded-full ring-4 ring-surface ${dot}`} />
      <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-4">{day}</div>
      <div className="mt-0.5 text-[14px] font-bold">{title}</div>
      <p className="mt-0.5 text-[13px] leading-relaxed text-ink-3">{body}</p>
    </li>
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
    <div className="relative h-[300px] overflow-x-auto overflow-y-hidden rounded-3xl border border-line bg-surface shadow-card [background-image:radial-gradient(var(--border-strong)_1px,transparent_1px)] [background-size:18px_18px]">
      <div className="relative h-full w-[620px]">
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
                stroke={b === 4 || b === 5 ? "var(--bad)" : b === 2 || b === 3 ? "var(--accent-line)" : "var(--border-strong)"}
                strokeDasharray={b === 5 ? "4 4" : undefined}
                strokeWidth="1.75"
              />
            );
          })}
        </svg>
        {nodes.map((n) => (
          <div key={n.label} className={`absolute rounded-2xl border-[1.5px] bg-surface px-3 py-2 shadow-card ${n.tone}`} style={{ left: n.x + 10, top: n.y + 12, width: n.w }}>
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-ink-4">{n.kind}</div>
            <div className="truncate text-[12px] font-semibold">{n.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

