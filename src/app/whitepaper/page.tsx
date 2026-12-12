import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { PrintButton } from "./print-button";

export const metadata: Metadata = {
  title: "Whitepaper · MINUTA",
  description:
    "MINUTA turns meetings into an accountable record: the promises people make, the decisions they reach, and what happened next. How it works, how it's built, and where it's going.",
  openGraph: { title: "The MINUTA Whitepaper", description: "Accountability infrastructure for meetings." },
};

const SECTIONS = [
  { id: "abstract", title: "Abstract" },
  { id: "problem", title: "1. The problem" },
  { id: "thesis", title: "2. Thesis" },
  { id: "product", title: "3. The product" },
  { id: "model", title: "4. The commitment model" },
  { id: "intelligence", title: "5. Intelligence layer" },
  { id: "audio", title: "6. Capturing calls" },
  { id: "architecture", title: "7. Architecture" },
  { id: "trust", title: "8. Security & privacy" },
  { id: "principles", title: "9. Design principles" },
  { id: "limits", title: "10. Limitations" },
  { id: "roadmap", title: "11. Roadmap" },
  { id: "conclusion", title: "12. Conclusion" },
];

export default function Whitepaper() {
  return (
    <div className="min-h-dvh bg-bg text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur print:hidden">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
          <div className="flex items-center gap-4">
            <Link href="/" aria-label="MINUTA home">
              <Logo size={24} />
            </Link>
            <span className="hidden h-5 w-px bg-line sm:block" />
            <span className="hidden text-sm font-medium text-ink-3 sm:block">Whitepaper</span>
          </div>
          <div className="flex items-center gap-2">
            <PrintButton />
            <ThemeToggle />
            <Link href="/" className="hidden h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-ink-2 hover:text-ink sm:inline-flex">
              <ArrowLeft className="size-3.5" /> Home
            </Link>
          </div>
        </div>
      </header>

      {/* Title */}
      <section className="p-2 sm:p-3">
        <div className="hero-bg relative overflow-hidden rounded-[28px] border border-white/80 px-6 py-16 sm:rounded-[40px] sm:px-12 sm:py-24 dark:border-line print:rounded-none print:border-0 print:py-10">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white/80 px-3 font-mono text-[11px] font-semibold tracking-wider text-accent-text uppercase dark:bg-surface">
              Whitepaper · v1.0 · December 2026
            </span>
            <h1 className="mt-6 font-display text-[44px] leading-[1.02] font-extrabold tracking-[-0.035em] sm:text-[72px]">
              Meetings end.
              <br />
              <span className="promise-underline">Accountability</span> doesn’t.
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-ink-2">
              MINUTA is an operating system for meetings. It turns conversations into a living record of who promised what, what was decided,
              and what actually happened next.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 lg:grid-cols-[220px_minmax(0,1fr)] print:block print:py-4">
        <aside className="hidden lg:block print:hidden">
          <nav aria-label="Contents" className="sticky top-24 space-y-0.5 text-[13px]">
            <p className="mb-3 font-mono text-[11px] font-semibold tracking-wider text-ink-4 uppercase">Contents</p>
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="block rounded-lg px-2.5 py-1.5 text-ink-3 transition-colors hover:bg-accent-soft hover:text-accent-text">
                {s.title}
              </a>
            ))}
          </nav>
        </aside>

        <article className="max-w-[720px] text-[16px] leading-[1.75] text-ink-2">
          <Section id="abstract" title="Abstract">
            <P>
              Most of the work a team agrees to do is agreed in a meeting. Yet the meeting itself leaves almost nothing behind that can hold
              anyone to it: a recording no one rewatches, notes no one rereads, and a set of promises that live only in the memory of the
              people who made them. MINUTA treats those promises as first-class data. It reads a meeting, from a pasted transcript, an
              uploaded file or a call recorded live in the browser, and extracts its <B>decisions</B>, <B>commitments</B> and{" "}
              <B>tasks</B> with the exact words that support each one. A person reviews everything before it is saved. From then on, every
              later meeting is read against that record, so MINUTA can notice when a promise is kept, repeated, quietly slips or is never
              mentioned again.
            </P>
            <P>
              This paper describes the problem, the model MINUTA uses to represent accountability, the intelligence layer built on Netlify
              AI Gateway, the infrastructure built on Netlify Database, the guarantees we make about data, and the limits of the current
              system.
            </P>
          </Section>

          <Section id="problem" title="1. The problem">
            <P>
              Meetings are where teams make promises. “I’ll send the revised proposal by Friday.” “We’ll have the staging build ready
              before the client call.” Each of these is a small contract between people. The meeting ends, and the contract evaporates.
            </P>
            <List
              items={[
                ["Promises are spoken, not written.", "The commitment exists in the transcript, if there is one, buried among small talk and tangents."],
                ["Context decays.", "A week later, nobody remembers whether the deadline was Friday or “early next week”, or who actually said they would do it."],
                ["Slippage is invisible.", "A deadline that moves once is normal. A deadline that moves three times across three meetings is a pattern, and no one is positioned to see it."],
                ["Tools capture the wrong thing.", "Transcription and summary tools produce more text. Task tools need someone to retype what was agreed. Neither connects one meeting to the next."],
              ]}
            />
            <P>
              The result is a familiar cost: work that was promised and never started, decisions that get re-argued because nobody can
              find where they were made, and managers who spend their one-to-ones reconstructing what was agreed instead of moving it
              forward.
            </P>
          </Section>

          <Section id="thesis" title="2. Thesis">
            <Quote>A meeting is not a document to summarise. It is a set of obligations to track.</Quote>
            <P>
              MINUTA starts from a simple position: the valuable output of a meeting is not its summary but its <B>commitments</B> and{" "}
              <B>decisions</B>, and those only become useful when they persist across meetings. A summary is read once. A commitment has a
              life: it is made, it is worked on, it is mentioned again, its deadline moves, and eventually it is fulfilled or abandoned.
              Software that understands that life can do something summaries cannot: it can tell you what is overdue, what keeps slipping,
              and what was decided, with the receipts.
            </P>
          </Section>

          <Section id="product" title="3. The product">
            <P>MINUTA is organised around one loop, repeated every time a team meets.</P>
            <Flow
              steps={[
                ["Capture", "Paste a transcript, upload a file or recording, or record the call in the browser."],
                ["Extract", "AI finds decisions, commitments, tasks and open questions, each with a verbatim quote."],
                ["Review", "A person edits, removes or approves every item. Nothing is saved without approval."],
                ["Track", "Commitments carry owners, dates and status, and are matched against later meetings."],
                ["Recall", "Ask questions in plain language and get answers that cite their sources."],
              ]}
            />
            <H3>Modules</H3>
            <Table
              head={["Module", "What it does"]}
              rows={[
                ["Meeting Intelligence", "Turns a transcript into a structured draft: summary, topics, decisions, commitments, action items and unresolved questions, plus updates to commitments from earlier meetings."],
                ["Commitments", "Every promise with its owner, due date, the words it was made in, its status, and a history of each later mention: follow-ups, progress, deadline changes, fulfilment."],
                ["Decisions", "A searchable log of what was decided, by whom, in which meeting, with its status (active, revisited, superseded, reversed)."],
                ["Tasks", "Concrete action items, optionally linked to the commitment they deliver."],
                ["AI Memory", "A question-answering assistant grounded in the workspace’s own record. Every claim cites a numbered source that opens the original meeting."],
                ["Briefings", "Before the next meeting: outstanding commitments, approaching deadlines, previous decisions, open questions and a suggested agenda."],
                ["Commitment Graph", "An interactive map of people, projects, meetings, decisions and the promises that connect them."],
                ["Reports & insights", "Follow-through rates and patterns computed from recorded data, labelled as observations, not verdicts."],
              ]}
            />
          </Section>

          <Section id="model" title="4. The commitment model">
            <P>
              The core of MINUTA is a small, explicit data model for accountability. A <B>commitment</B> is stored with both the{" "}
              <B>original statement</B> (the exact words, verbatim from the transcript) and a <B>normalised</B> form (“Finish the landing
              page redesign”). Keeping the original words means any claim MINUTA makes can be checked against what was actually said.
            </P>
            <Lifecycle />
            <P>
              Deadlines are resolved to absolute dates relative to the meeting date (“by Wednesday” in a Monday meeting becomes a concrete
              date), while the spoken form is kept alongside it. When a later meeting moves a deadline, the commitment is not overwritten:
              a <Code>commitment_mention</Code> records the meeting, the words used, the previous date and the new one.
            </P>
            <H3>Cross-meeting memory</H3>
            <P>
              When a new meeting is analysed, MINUTA gives the model the workspace’s open commitments, each with a short reference such as{" "}
              <Code>C3</Code>. The model may only report an update to a commitment if it can quote the new transcript as evidence. Each
              update has one of a fixed set of kinds:
            </P>
            <div className="my-6 flex flex-wrap gap-2">
              {["origin", "follow_up", "repeated", "progress", "deadline_changed", "blocked", "fulfilled"].map((k) => (
                <span key={k} className="rounded-full border border-line bg-surface px-3 py-1 font-mono text-[12px] text-ink-2">
                  {k}
                </span>
              ))}
            </div>
            <P>
              The chain of mentions is what turns a list of tasks into a history. It is how MINUTA can say “this deadline has moved twice”
              or “this was promised three meetings ago and has not come up since”, and show exactly where each of those facts came from.
            </P>
          </Section>

          <Section id="intelligence" title="5. Intelligence layer">
            <P>
              All AI in MINUTA runs on the server, through <B>Netlify AI Gateway</B>. The gateway supplies provider credentials at runtime,
              so no API key is stored in the codebase or ever reaches the browser.
            </P>
            <List
              items={[
                ["Structured extraction.", "Meeting analysis uses Claude with a strict output schema (validated with zod). The model must return decisions, commitments, tasks and commitment updates in a fixed shape, with verbatim quotes. Output that does not validate is rejected, not patched."],
                ["Human in the loop.", "The analysis is a draft. The person reviewing it can edit any field, remove items, or discard the whole draft. Only approved items are written to the database."],
                ["Grounded answers.", "AI Memory retrieves relevant decisions, commitments, meetings and transcript excerpts with Postgres full-text search, numbers them as sources, and requires the model to cite them as [S1], [S2]… When the record has no answer, the assistant must say so."],
                ["Speech to text.", "Audio is transcribed through the same gateway by a model that accepts audio input, with speaker labels where voices can be told apart. If no speech model is reachable, MINUTA says so and never invents a transcript."],
                ["Bounded latency.", "Every AI request has an explicit time budget so it finishes, or fails cleanly, within the serverless function limit."],
              ]}
            />
            <Callout title="What the AI is not allowed to do">
              Invent a commitment that was not said. Assign an owner who did not speak. Report progress without quoting it. Present an
              observation about follow-through as a judgement about a person.
            </Callout>
          </Section>

          <Section id="audio" title="6. Capturing calls">
            <P>
              Most meetings are calls. MINUTA can record one directly in the browser, without a bot joining the meeting: it captures the
              microphone and, in Chromium browsers, the audio of the tab running Zoom, Google Meet or Teams. Recording only starts after
              the user confirms that everyone on the call knows it is being recorded.
            </P>
            <Flow
              steps={[
                ["Record", "Microphone and tab audio are mixed in the browser (Web Audio)."],
                ["Segment", "Every minute, a self-contained compressed part (Opus, about 180 KB) is closed."],
                ["Transcribe", "Each part is transcribed while the call continues, with the previous text as context."],
                ["Assemble", "Parts are joined in order. Failed parts can be retried before saving."],
              ]}
            />
            <P>
              Uploaded recordings follow the same path: the browser decodes the file and re-encodes it into one-minute Ogg Opus parts using
              WebCodecs, so even a long recording stays within request size and time limits. Audio is never stored; only the transcript
              the user reviews is saved.
            </P>
          </Section>

          <Section id="architecture" title="7. Architecture">
            <Architecture />
            <List
              items={[
                ["Application.", "Next.js (App Router) with React, deployed on Netlify. API routes run as Netlify Functions."],
                ["Data.", "Netlify Database (Postgres) holds every record: workspaces, users, people, projects, meetings, transcripts, decisions, commitments and their mentions, tasks, insights, assistant conversations and an activity log. The schema is applied by versioned SQL migrations on deploy."],
                ["Search.", "Generated tsvector columns with GIN indexes give full-text search over meetings, transcripts, decisions and commitments, which powers both global search and AI Memory retrieval."],
                ["AI.", "Netlify AI Gateway routes analysis, briefings, insights and the assistant to Claude, and speech-to-text to an audio-capable model."],
              ]}
            />
          </Section>

          <Section id="trust" title="8. Security & privacy">
            <List
              items={[
                ["Workspace isolation.", "Every request resolves the session and verifies workspace membership. Every query is scoped by workspace, and ids received from the client are checked against it."],
                ["Accounts.", "Passwords are hashed with scrypt and a per-user salt. Sign-up and login are rate-limited per email and IP, with limits stored in the database so they hold across serverless instances. Session tokens are stored only as hashes and rotated on sign-in."],
                ["Secrets stay on the server.", "AI and database credentials are injected at runtime and are never sent to the browser."],
                ["Validation.", "Every input is validated on the server. Transcripts are never written to logs."],
                ["Deletion.", "Users can delete a meeting (and everything extracted from it), conversations, briefings, people, a whole workspace, or their account with every workspace they own."],
                ["Consent.", "Call recording requires an explicit confirmation that all participants know they are being recorded."],
              ]}
            />
          </Section>

          <Section id="principles" title="9. Design principles">
            <div className="my-6 grid gap-3 sm:grid-cols-2">
              {[
                ["Receipts over summaries", "Every extracted item carries the words it came from."],
                ["People approve, AI proposes", "Nothing the model produces is saved without review."],
                ["Honest about uncertainty", "No fake data, no invented numbers. When the record is silent, MINUTA says so."],
                ["Observations, not verdicts", "Patterns describe recorded behaviour. They do not grade people."],
                ["Memory across meetings", "A meeting is read in the context of every meeting before it."],
                ["Private by default", "Each workspace is isolated; data can be deleted at any time."],
              ].map(([t, b]) => (
                <div key={t} className="rounded-2xl border border-line bg-surface p-5">
                  <p className="font-display text-[16px] font-bold text-ink">{t}</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-ink-3">{b}</p>
                </div>
              ))}
            </div>
          </Section>

          <Section id="limits" title="10. Limitations">
            <P>We would rather state the limits of the current system than discover them for you.</P>
            <List
              items={[
                ["Extraction is probabilistic.", "Models can miss a commitment or misread an owner. This is why every draft is reviewed and every item keeps its quote."],
                ["Speaker attribution depends on the audio.", "Speaker labels are best-effort. Transcripts with names (“Sarah: …”) give the best results."],
                ["Tab audio is Chromium-only.", "Other browsers can record the microphone; capturing a meeting tab needs Chrome or Edge on desktop."],
                ["No calendar or meeting-platform integration yet.", "Meetings are added by pasting, uploading or recording, not imported automatically."],
                ["No password reset by email yet.", "It requires an email provider, which is on the roadmap."],
              ]}
            />
          </Section>

          <Section id="roadmap" title="11. Roadmap">
            <P>The following are planned, not shipped. Priorities will follow what teams actually use.</P>
            <Roadmap
              items={[
                ["Next", "Calendar sync, so briefings appear before meetings automatically; email password reset; export of commitments and decisions."],
                ["Then", "Nudges in Slack and email when a commitment is due or has gone quiet; shared workspaces with invitations and roles."],
                ["Later", "Direct imports from meeting platforms; team-level follow-through trends; SSO for organisations."],
              ]}
            />
          </Section>

          <Section id="conclusion" title="12. Conclusion">
            <P>
              Teams do not need more meeting notes. They need a memory that keeps the promises made in meetings visible until they are
              kept. MINUTA reads every meeting against the ones before it, shows its sources, and leaves the final word to people. That is
              what we mean by an operating system for meetings: not a better way to record what was said, but a reliable way to follow
              through on it.
            </P>
            <div className="mt-10 flex flex-wrap gap-3 print:hidden">
              <Link href="/signup" className="inline-flex h-11 items-center gap-1.5 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink shadow-[0_6px_16px_-6px_rgb(92_4_152/0.55)] hover:brightness-110">
                Create a workspace <ArrowRight className="size-4" />
              </Link>
              <Link href="/" className="inline-flex h-11 items-center rounded-full border border-line bg-surface px-5 text-sm font-semibold text-ink hover:bg-surface-2">
                Explore the demo
              </Link>
            </div>
          </Section>

          <footer className="mt-16 border-t border-line pt-6 text-[13px] text-ink-4">
            MINUTA Whitepaper v1.0 · December 2026 · useminuta.netlify.app · Built on Netlify AI Gateway and Netlify Database.
          </footer>
        </article>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 pb-12 print:break-inside-auto">
      <h2 className="mb-5 font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink sm:text-[32px]">{title}</h2>
      {children}
    </section>
  );
}

const P = ({ children }: { children: React.ReactNode }) => <p className="mb-5">{children}</p>;
const B = ({ children }: { children: React.ReactNode }) => <strong className="font-semibold text-ink">{children}</strong>;
const H3 = ({ children }: { children: React.ReactNode }) => <h3 className="mt-10 mb-4 font-display text-[19px] font-bold text-ink">{children}</h3>;
const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="rounded-md bg-accent-soft px-1.5 py-0.5 font-mono text-[13px] text-accent-text">{children}</code>
);

function Quote({ children }: { children: React.ReactNode }) {
  return (
    <blockquote className="my-8 border-l-4 border-accent pl-6 font-display text-[24px] leading-snug font-bold tracking-[-0.015em] text-ink">{children}</blockquote>
  );
}

function List({ items }: { items: [string, string][] }) {
  return (
    <ul className="my-6 space-y-3">
      {items.map(([t, b]) => (
        <li key={t} className="flex gap-3">
          <span className="mt-[11px] size-1.5 shrink-0 rounded-full bg-accent" />
          <span>
            <B>{t}</B> {b}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Callout({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="my-8 rounded-2xl border border-accent-line/40 bg-accent-soft/60 p-6">
      <p className="font-mono text-[11px] font-semibold tracking-wider text-accent-text uppercase">{title}</p>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{children}</p>
    </div>
  );
}

function Flow({ steps }: { steps: [string, string][] }) {
  return (
    <ol className="my-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(130px,1fr))]">
      {steps.map(([t, b], i) => (
        <li key={t} className="relative rounded-2xl border border-line bg-surface p-4">
          <span className="font-mono text-[11px] font-semibold text-accent-text">0{i + 1}</span>
          <p className="mt-1 font-display text-[15px] font-bold text-ink">{t}</p>
          <p className="mt-1 text-[13px] leading-snug text-ink-3">{b}</p>
        </li>
      ))}
    </ol>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="my-6 overflow-hidden rounded-2xl border border-line">
      <table className="w-full text-left text-[14px]">
        <thead className="bg-surface-2 text-[12px] tracking-wide text-ink-3 uppercase">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line bg-surface">
          {rows.map((r) => (
            <tr key={r[0]} className="align-top">
              <td className="w-44 px-4 py-3 font-semibold text-ink">{r[0]}</td>
              <td className="px-4 py-3 leading-relaxed text-ink-2">{r[1]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Lifecycle() {
  const states = [
    ["open", "Made in a meeting, with owner and date"],
    ["in_progress", "Work reported in a later meeting"],
    ["fulfilled", "Done, with evidence attached"],
  ];
  return (
    <figure className="my-8 rounded-2xl border border-line bg-surface p-6">
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        {states.map(([s, d], i) => (
          <div key={s} className="flex flex-1 items-center gap-3">
            <div className="flex-1 rounded-xl border border-accent-line/40 bg-accent-soft/50 p-3">
              <p className="font-mono text-[12px] font-semibold text-accent-text">{s}</p>
              <p className="mt-0.5 text-[12px] leading-snug text-ink-3">{d}</p>
            </div>
            {i < states.length - 1 && <ArrowRight className="hidden size-4 shrink-0 text-ink-4 sm:block" />}
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-xl border border-dashed border-line p-3 text-[12px] text-ink-3">
        <span className="font-mono font-semibold text-ink-2">abandoned</span>: can be reached from any open state, and is recorded rather
        than deleted. Deadline changes and repeats are logged as mentions without changing the state.
      </div>
      <figcaption className="mt-3 text-[12px] text-ink-4">Figure 1. Commitment lifecycle.</figcaption>
    </figure>
  );
}

function Architecture() {
  const box = "rounded-xl border border-line bg-surface p-3 text-center";
  return (
    <figure className="my-8 rounded-2xl border border-line bg-surface-2/60 p-6">
      <div className="grid gap-3 text-[13px] sm:grid-cols-3">
        <div className={box}>
          <p className="font-display font-bold text-ink">Browser</p>
          <p className="mt-1 text-[12px] text-ink-3">Next.js UI · call recorder · Opus encoder</p>
        </div>
        <div className={`${box} border-accent-line/50`}>
          <p className="font-display font-bold text-ink">Netlify Functions</p>
          <p className="mt-1 text-[12px] text-ink-3">API routes · sessions · validation · workspace scoping</p>
        </div>
        <div className="grid gap-3">
          <div className={box}>
            <p className="font-display font-bold text-ink">Netlify AI Gateway</p>
            <p className="mt-1 text-[12px] text-ink-3">Claude · speech-to-text</p>
          </div>
          <div className={box}>
            <p className="font-display font-bold text-ink">Netlify Database</p>
            <p className="mt-1 text-[12px] text-ink-3">Postgres · full-text search</p>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-[12px] text-ink-4">Figure 2. The browser never talks to the AI providers or the database directly.</figcaption>
    </figure>
  );
}

function Roadmap({ items }: { items: [string, string][] }) {
  return (
    <ol className="my-6 space-y-3">
      {items.map(([phase, body]) => (
        <li key={phase} className="flex gap-4 rounded-2xl border border-line bg-surface p-4">
          <span className="h-fit rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-accent-text uppercase">{phase}</span>
          <span className="text-[14px] leading-relaxed">{body}</span>
        </li>
      ))}
    </ol>
  );
}
