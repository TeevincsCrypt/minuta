# MINUTA

**The AI Operating System for Meetings.** Every conversation. Every commitment. Every outcome.

MINUTA is an AI meeting operating system that transforms conversations into decisions, tracks commitments across meetings, and ensures teams follow through.

Built for **Netlify Unwrapped 2026 · Week 2: Work Tools**.

**Live:** https://useminuta.netlify.app

---

## For judges: try it in 30 seconds

1. Open https://useminuta.netlify.app and click **Explore the demo**. No sign-up or password is needed.
2. You get a private copy of **Acme Studio**, a sample workspace with six meetings. Sample records are labelled *Sample*. Everything you add is analysed live and saved to Netlify Database.
3. The **Guided demo** card on the Overview walks through the core flows:
   - open a meeting and read its transcript, with promises highlighted;
   - mark an overdue commitment fulfilled, with evidence;
   - ask the AI assistant a question and open its cited sources;
   - explore the Commitment Graph;
   - **Add a new meeting** → *Load sample follow-up* → *Save & analyse*. MINUTA links the new conversation to earlier promises: the landing page is marked done, the CRM deadline moves a second time, and the Northwind prototype gets a new date.
   - prepare a briefing for the next meeting.
4. **Record a call**: *Add a new meeting* → *Record call*. Allow the microphone (in Chrome or Edge you can also share a Zoom/Meet/Teams tab's audio), confirm consent and talk. The transcript fills in every minute while you speak, with speaker labels; *End call*, then *Save & analyse*.

**Test credentials.** None needed for the demo: each visitor gets an isolated sample workspace, and **Settings → Reset demo data** starts it fresh. To try accounts, click **Sign up** (any email and an 8+ character password) or use the test account given in the submission form. Signing up while exploring the demo keeps the demo in your new account.

---

## What it does

| Module | What's real |
|---|---|
| **Intelligence Dashboard** | Stats are SQL aggregates, never hardcoded. Follow-through score = fulfilled ÷ (fulfilled + overdue + abandoned). Deterministic pattern detection, plus an AI daily briefing stored in `ai_insights`. |
| **Meeting Intelligence** | Paste a transcript, upload `.txt/.md/.vtt/.srt` (caption timestamps are stripped), upload a recording (up to 50 MB), or **record a call** in the browser: microphone plus, optionally, a meeting tab's audio. Audio is sent in 1-minute parts (calls are transcribed live while you talk; long files are re-encoded to Opus in the browser) and transcribed through AI Gateway with speaker labels. If no speech model is available, the app says so and never fakes a transcript. The AI returns structured output (zod-validated) that **you review and edit before anything is saved**. |
| **Commitment Intelligence** | Each commitment keeps its original quote, a normalized statement, owner, deadline (and the words used to say it), source meeting, status, completion evidence, related commitments, tasks, and a cross-meeting timeline (`commitment_mentions`: follow-up, progress, deadline moved, blocked, fulfilled). Detected patterns: repeated promises, missed deadlines, unresolved responsibility, repeated discussions, recurring questions. All are labelled as observations. |
| **Decision Engine** | Postgres full-text search (tsvector + ranking). Decisions can be revisited, superseded or reversed. |
| **Action Engine** | Tasks with Not started / In progress / Completed / Blocked, plus derived Overdue. They are editable inline and can be created from a commitment. |
| **AI Memory** | Retrieval-augmented. Postgres FTS over decisions, commitments, meetings and transcript excerpts feeds numbered sources to the model, which must cite `[S#]` and must say so when the record has no answer. Sources are clickable. |
| **Meeting Briefing** | Pre-meeting briefing from history: outstanding commitments, approaching deadlines, previous decisions, open questions and a suggested agenda. Every item links to its source record. |
| **Commitment Graph** | React Flow + dagre layout built only from database foreign keys: meeting → decision → commitment → owner / task, with follow-up edges back to later meetings. Hover traces a thread; click opens it. |
| **Reports** | Follow-through by person and project, outcome distribution, and weekly made-vs-fulfilled. |

## How Netlify powers it

**Netlify AI Gateway** powers every intelligent feature. All calls are server-side, so keys never reach the browser:

- `src/lib/server/ai/analyze.ts`: structured extraction of the summary, decisions, commitments, action items, open questions, and **updates to existing commitments**. The model sees the workspace's open commitments as refs (`C1…`) so it can link a new conversation to earlier promises.
- `src/lib/server/ai/memory.ts`: grounded Q&A with citations.
- `src/lib/server/ai/insights.ts`: daily briefing.
- `src/lib/server/ai/briefing.ts`: meeting briefing.
- `src/lib/server/ai/transcribe.ts`: speech-to-text through AI Gateway (Gemini with inline audio, sent as JSON; OpenAI audio models as fallback).
- `src/lib/audio.ts`, `src/components/call-recorder.tsx`: in-browser call recording, part splitting and Ogg Opus encoding.
- `src/lib/server/ai/client.ts`: model fallback chain, JSON-schema output with zod validation and one repair turn, and honest `503 ai_unavailable` errors.

**Netlify Database** (Postgres) holds every record. The schema lives in `netlify/database/migrations/0001_initial-schema/migration.sql`:

- tables: `workspaces`, `users`, `workspace_members`, `sessions`, `people`, `projects`, `meetings`, `meeting_participants`, `transcripts`, `decisions`, `commitments`, `commitment_mentions`, `tasks`, `ai_insights`, `assistant_conversations`, `assistant_messages`, `activity_logs`;
- generated `tsvector` columns with GIN indexes power search and assistant retrieval;
- the cross-meeting relationships (`commitment_mentions`, `previous_commitment_id`, `decision_id`) are what make the timeline, pattern detection and graph possible.

## Privacy & security

- AI calls and DB access happen only in server routes. API keys come from AI Gateway at runtime and are never sent to the client.
- Accounts use email + password. Passwords are hashed with scrypt and a per-user salt; sign-up and login are rate-limited per email and IP (stored in the database, so limits hold across serverless instances). The session token is rotated on sign-up and login. The demo stays open to everyone as a guest session; creating your own workspace requires an account.
- Every request resolves the session (only a sha256 of the token is stored) and verifies workspace membership. Every query is scoped by `workspace_id`, and ids from request bodies are checked against the workspace.
- Every input is validated with zod. Transcripts are never written to logs.
- Call recording needs a consent confirmation before it starts. Audio is never stored: each part goes to the transcription model and only the reviewed transcript is saved.
- Deletion: a meeting (cascades to everything extracted from it), conversations, briefings, people, the whole workspace (type-to-confirm), or your account with every workspace you own (password-confirmed). Unused demo workspaces are purged after 30 days.
- AI output is saved only after the user approves it. Insights are labelled as observations from recorded data, not verified facts.

## Run locally

```bash
npm install
cp .env.example .env.local        # set NETLIFY_DB_URL to a Postgres database
npm run db:migrate                # applies netlify/database/migrations/*
npm run dev
```

Without AI Gateway credentials, everything that isn't AI keeps working: demo data, CRUD, search, graph, reports and pattern detection. AI features show a clear "not configured" state. With the Netlify CLI, `netlify dev` injects both the database URL and AI Gateway credentials.

## Deploy to Netlify

1. Import the repository in Netlify. The build settings come from `netlify.toml`.
2. Enable **Netlify Database** for the site (`npx netlify database init` or the UI). Migrations in `netlify/database/migrations` are applied on deploy.
3. **AI Gateway** is enabled automatically on Netlify, so no keys are needed. Optionally set `MINUTA_AI_MODEL` to pin a model.

## Stack

Next.js 16 (App Router, route handlers → Netlify Functions) · TypeScript · Tailwind CSS v4 · Radix primitives · Lucide · React Flow + dagre · SWR · zod · `@netlify/database` · Anthropic and OpenAI SDKs through Netlify AI Gateway.

## Submission

**One-liner.** MINUTA is an AI meeting operating system that transforms conversations into decisions, tracks commitments across meetings, and ensures teams follow through.

**Technical explanation.** MINUTA uses Netlify AI Gateway to power meeting intelligence, structured decision and commitment extraction, contextual meeting memory and AI-powered briefings. Netlify Database provides persistent PostgreSQL storage for meetings, participants, decisions, tasks and commitments, allowing the application to connect conversations across time.
