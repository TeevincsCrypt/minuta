import "server-only";
import { insertMany, type Tx } from "./db";

/**
 * SAMPLE DATA for the "Acme Studio" demo workspace.
 *
 * Every visitor who opens the demo gets their own private copy, generated with dates relative to
 * today so that overdue, upcoming and fulfilled commitments stay realistic whenever it is opened.
 * Meetings are flagged `is_sample = true` and shown with a "Sample" badge; their summaries were
 * written by hand for the demo (ai_model = 'sample'). Any meeting a visitor adds is analysed live
 * through Netlify AI Gateway, and sample meetings can be re-analysed live too.
 */

const DAY = 86_400_000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export async function seedDemoWorkspace(tx: Tx, workspaceId: string, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const at = (offset: number) => new Date(today + offset * DAY);
  const d = (offset: number) => at(offset).toISOString().slice(0, 10);
  const wd = (offset: number) => WEEKDAYS[at(offset).getUTCDay()];
  const md = (offset: number) => `${MONTHS[at(offset).getUTCMonth()]} ${at(offset).getUTCDate()}`;
  const ord = (offset: number) => {
    const n = at(offset).getUTCDate();
    const suffix = n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th";
    return `${n}${suffix}`;
  };
  const meetingTime = (offset: number, hour: number) => new Date(today + offset * DAY + hour * 3_600_000).toISOString();

  // People ------------------------------------------------------------------------------
  const peopleRows = await insertMany<{ id: string; name: string }>(
    tx,
    "people",
    [
      { workspace_id: workspaceId, name: "Sarah Chen", title: "Design Lead", color: "#e5484d", email: "sarah@acme.example" },
      { workspace_id: workspaceId, name: "Marcus Bell", title: "Engineering Lead", color: "#3e63dd", email: "marcus@acme.example" },
      { workspace_id: workspaceId, name: "Priya Raman", title: "Marketing Manager", color: "#f76b15", email: "priya@acme.example" },
      { workspace_id: workspaceId, name: "Diego Alvarez", title: "Head of Product", color: "#8e4ec6", email: "diego@acme.example" },
      { workspace_id: workspaceId, name: "Lena Okafor", title: "Client Partner", color: "#30a46c", email: "lena@acme.example" },
      { workspace_id: workspaceId, name: "Tom Becker", title: "Frontend Engineer", color: "#0d9488", email: "tom@acme.example" },
    ],
    "id, name",
  );
  const P = Object.fromEntries(peopleRows.map((p) => [p.name.split(" ")[0], p.id])) as Record<
    "Sarah" | "Marcus" | "Priya" | "Diego" | "Lena" | "Tom",
    string
  >;

  // Projects ----------------------------------------------------------------------------
  const projectRows = await insertMany<{ id: string; name: string }>(
    tx,
    "projects",
    [
      { workspace_id: workspaceId, name: "Website Redesign", color: "#e5484d", description: "New marketing site on the Atlas design system." },
      { workspace_id: workspaceId, name: "Q1 Campaign Launch", color: "#f76b15", description: "Self-serve trial campaign for Q1." },
      { workspace_id: workspaceId, name: "Northwind Client Portal", color: "#30a46c", description: "Client portal for Northwind Traders (phase 1: read-only dashboards)." },
      { workspace_id: workspaceId, name: "Pricing & Packaging", color: "#8e4ec6", description: "New pricing tiers for the self-serve plan." },
    ],
    "id, name",
  );
  const PR = {
    web: projectRows.find((p) => p.name === "Website Redesign")!.id,
    campaign: projectRows.find((p) => p.name === "Q1 Campaign Launch")!.id,
    northwind: projectRows.find((p) => p.name === "Northwind Client Portal")!.id,
    pricing: projectRows.find((p) => p.name === "Pricing & Packaging")!.id,
  };

  // Meetings ----------------------------------------------------------------------------
  type MeetingSeed = {
    key: string;
    offset: number;
    hour: number;
    title: string;
    type: string;
    project: string | null;
    duration: number;
    participants: (keyof typeof P)[];
    summary: string;
    topics: { title: string; detail: string }[];
    unresolved: string[];
    transcript: string;
  };

  const meetings: MeetingSeed[] = [
    {
      key: "m1",
      offset: -21,
      hour: 14,
      title: "Q1 Planning Kickoff",
      type: "planning",
      project: null,
      duration: 50,
      participants: ["Diego", "Sarah", "Marcus", "Priya"],
      summary:
        "The team set Q1 priorities. They agreed to redesign the marketing website before the Q1 campaign and set an initial campaign launch date. Priya will draft the campaign brief, Diego will finalise the roadmap and Marcus will stand up a staging environment for the new site.",
      topics: [
        { title: "Q1 priorities", detail: "Website redesign and the self-serve trial campaign are the two headline initiatives." },
        { title: "Campaign timing", detail: `Initial launch date set for ${wd(-3)}, ${md(-3)}.` },
        { title: "Staging environment", detail: "The redesign needs its own staging environment before design hand-off." },
      ],
      unresolved: ["Do we need a separate landing page for enterprise visitors?"],
      transcript: `Diego Alvarez: Okay, let's get going. This is the Q1 kickoff. Two big things on the table: the website redesign and the self-serve trial campaign.
Priya Raman: From marketing's side, the campaign really depends on the new site. Sending paid traffic to the current landing page would be a waste.
Sarah Chen: Agreed. The current site doesn't match the product anymore. I'd like to move everything onto the Atlas design system.
Diego Alvarez: Then let's make it official. We redesign the marketing website before the Q1 campaign goes out. Everyone okay with that?
Marcus Bell: Yes. Engineering can support that.
Diego Alvarez: Great. For the campaign, let's target ${wd(-3)} the ${ord(-3)} as the launch date. It gives us three weeks.
Priya Raman: Tight, but doable. I'll have the campaign brief drafted by ${wd(-17)}.
Diego Alvarez: I'll finalize the Q1 roadmap and share it with everyone by ${wd(-16)}.
Marcus Bell: I'll set up the staging environment for the new site by next ${wd(-14)}, so design can hand things off properly.
Sarah Chen: That works. One open question: do we need a separate landing page for enterprise visitors, or is one page enough?
Diego Alvarez: Let's park that for now. Thanks everyone.`,
    },
    {
      key: "m2",
      offset: -15,
      hour: 16,
      title: "Website Redesign Sync",
      type: "design review",
      project: PR.web,
      duration: 35,
      participants: ["Sarah", "Marcus", "Tom", "Diego"],
      summary:
        "Design and engineering aligned on the redesign plan. Staging is live. The team adopted the Atlas design system for all redesigned pages. Sarah committed to finishing the landing page redesign by Wednesday and Tom will migrate the navigation components to Atlas.",
      topics: [
        { title: "Atlas design system", detail: "All redesigned pages will use Atlas components and tokens." },
        { title: "Landing page", detail: "The new landing page is the first deliverable and blocks the campaign." },
        { title: "Staging", detail: "Marcus confirmed the staging environment is live." },
      ],
      unresolved: [],
      transcript: `Sarah Chen: Quick sync on the redesign. Marcus, how's staging?
Marcus Bell: Staging is live as of yesterday. You can deploy previews to it now.
Sarah Chen: Perfect. I want to propose that every redesigned page uses Atlas, no one-off components.
Tom Becker: Fine by me, as long as the navigation gets migrated first. That's where most of the custom CSS lives.
Diego Alvarez: Let's decide that: Atlas for all redesigned pages.
Sarah Chen: Great. I'll finish the landing page redesign by ${wd(-13)}.
Tom Becker: I'll migrate the navigation components to Atlas by ${wd(-10)}.
Diego Alvarez: The landing page is what the campaign is waiting on, so that one matters most.
Sarah Chen: Understood.`,
    },
    {
      key: "m3",
      offset: -12,
      hour: 15,
      title: "Northwind Client Check-in",
      type: "client",
      project: PR.northwind,
      duration: 40,
      participants: ["Lena", "Diego", "Marcus"],
      summary:
        "Check-in with Northwind Traders on the client portal. The team decided to deliver the portal in two phases, with phase 1 limited to read-only dashboards. Lena promised a revised statement of work and Marcus promised Northwind a clickable prototype. Phase 2 pricing and SSO requirements remain open.",
      topics: [
        { title: "Phased delivery", detail: "Phase 1 read-only dashboards; phase 2 adds editing and integrations." },
        { title: "Prototype", detail: "Northwind wants a clickable prototype before signing off on phase 1 scope." },
        { title: "Commercials", detail: "Revised SOW needed to reflect the phased approach." },
      ],
      unresolved: ["What is the pricing for Northwind phase 2?", "Does Northwind need SSO in phase 1?"],
      transcript: `Lena Okafor: Thanks for joining. Northwind's main concern is time to value. They want to see something soon.
Diego Alvarez: Then let's split it. Phase one is read-only dashboards. Phase two adds editing and the ERP integration.
Marcus Bell: That's much more realistic for us. Let's go with the two phases.
Lena Okafor: Okay, decided: two phases, phase one is read-only dashboards. I'll send Northwind the revised statement of work by ${wd(-10)}.
Lena Okafor: They also asked for a clickable prototype before they sign off on phase one.
Marcus Bell: We'll have a clickable portal prototype to Northwind by ${wd(-4)}, the ${ord(-4)}.
Lena Okafor: Good, I'll tell them. They'll hold us to that date.
Diego Alvarez: What about pricing for phase two?
Lena Okafor: Not settled. And they haven't told us whether they need SSO in phase one.
Diego Alvarez: Let's figure both out before the next check-in.`,
    },
    {
      key: "m4",
      offset: -8,
      hour: 15,
      title: "Weekly Product Sync",
      type: "team sync",
      project: PR.web,
      duration: 45,
      participants: ["Diego", "Sarah", "Marcus", "Priya", "Tom"],
      summary:
        "The landing page redesign missed its Wednesday deadline and was re-committed for this week. Because the campaign depends on the new landing page, the team postponed the campaign launch by roughly two weeks. Priya delivered the campaign brief and Diego shared the roadmap. Priya committed to final campaign assets and Marcus to the CRM API integration.",
      topics: [
        { title: "Landing page status", detail: "Not finished; Sarah needs more time for responsive layouts." },
        { title: "Campaign launch date", detail: `Moved from ${md(-3)} to ${md(6)}.` },
        { title: "CRM integration", detail: "Lead capture on the new site requires the CRM API integration." },
      ],
      unresolved: ["Who signs off the final landing page copy?"],
      transcript: `Diego Alvarez: Let's start with the website. Sarah, where's the landing page?
Sarah Chen: Honestly, it's not done. The responsive layouts took longer than I expected. I'll get the landing page finished by ${wd(-6)}.
Diego Alvarez: Okay. That means the campaign can't launch on the original date.
Priya Raman: Agreed, I don't want to launch onto the old page. Can we move the launch?
Diego Alvarez: Let's postpone the campaign launch by two weeks, to ${wd(6)} ${md(6)}, so it ships after the new landing page.
Priya Raman: Works for me. By the way, the campaign brief is done, it's in the shared drive since last week.
Diego Alvarez: Thanks. And I shared the roadmap on Monday, as promised.
Tom Becker: Navigation migration is about halfway done.
Priya Raman: I'll deliver the final campaign assets by ${wd(-2)}.
Marcus Bell: For lead capture we need the CRM integration. The API integration with the CRM will be done by ${wd(3)} ${md(3)}.
Sarah Chen: One thing: who signs off the final landing page copy? Marketing or design?
Diego Alvarez: Good question. Let's come back to it.`,
    },
    {
      key: "m5",
      offset: -5,
      hour: 17,
      title: "Campaign Launch Review",
      type: "review",
      project: PR.campaign,
      duration: 40,
      participants: ["Priya", "Diego", "Sarah", "Lena"],
      summary:
        "Third meeting in a row to discuss the campaign launch. The team decided to lead the campaign with the self-serve trial offer. Pricing for the new tiers is still unresolved; Diego will bring a pricing proposal. Campaign assets are about 60% done and Priya committed to final copy.",
      topics: [
        { title: "Campaign offer", detail: "Lead with the self-serve trial rather than a discount." },
        { title: "Pricing", detail: "New tiers not yet approved; affects campaign messaging." },
        { title: "Asset progress", detail: "Assets ~60% complete." },
      ],
      unresolved: ["Should the campaign mention the new pricing before it is approved?", "What is the pricing for Northwind phase 2?"],
      transcript: `Priya Raman: This is our third conversation about the campaign launch, so I'd like to leave with decisions.
Diego Alvarez: Fair. What's the main open item?
Priya Raman: The offer. I want to lead with the self-serve trial, not a discount.
Sarah Chen: The trial fits the new landing page better too.
Diego Alvarez: Agreed. We lead the campaign with the self-serve trial offer.
Priya Raman: Status: the campaign assets are about sixty percent done.
Lena Okafor: Can the campaign mention the new pricing tiers?
Diego Alvarez: Pricing isn't approved yet. I'll bring a pricing proposal for the new tiers by ${wd(1)}.
Priya Raman: And I'll have the final campaign copy ready for review by ${wd(2)}.
Sarah Chen: Tom finished the navigation migration yesterday, by the way.
Lena Okafor: Northwind keeps asking about phase two pricing as well. Still no answer there.
Diego Alvarez: Noted. Let's handle it with the pricing proposal.`,
    },
    {
      key: "m6",
      offset: -1,
      hour: 16,
      title: "Website Redesign Follow-up",
      type: "design review",
      project: PR.web,
      duration: 30,
      participants: ["Sarah", "Diego", "Tom", "Marcus"],
      summary:
        "Third redesign meeting with the landing page still unfinished (about 80% done); Sarah moved the deadline again. The team decided to ship the landing page before the campaign launch and let other marketing pages follow. Marcus reported that the Northwind prototype has slipped past the date promised to the client.",
      topics: [
        { title: "Landing page", detail: "80% done, deadline moved for the second time." },
        { title: "Launch sequencing", detail: "Landing page ships first; other pages follow after the campaign." },
        { title: "Northwind prototype", detail: "Slipped; blocked on API credentials from Northwind." },
      ],
      unresolved: ["Who owns the copy for the new pricing page?"],
      transcript: `Diego Alvarez: Website follow-up. Sarah, landing page?
Sarah Chen: About eighty percent there. Hero and pricing sections are left. I'll have it finished by ${wd(2)}, I promise this time.
Diego Alvarez: That's the second time the date has moved, so let's protect it. Let's ship the landing page before the campaign launch and let the other marketing pages follow later.
Tom Becker: Makes sense. I'll run accessibility QA on the landing page by ${wd(3)}.
Sarah Chen: And I'll hand off the pricing page design to Tom by ${wd(4)}.
Marcus Bell: Separate thing: the Northwind prototype has slipped. We're blocked on API credentials from their side, so it won't make the date we gave them.
Diego Alvarez: Lena needs to know today. That was a promise to the client.
Tom Becker: Who's writing the copy for the new pricing page?
Diego Alvarez: Nobody owns that yet. Let's figure it out.`,
    },
  ];

  const meetingRows = await insertMany<{ id: string }>(
    tx,
    "meetings",
    meetings.map((m) => ({
      workspace_id: workspaceId,
      project_id: m.project,
      title: m.title,
      meeting_type: m.type,
      occurred_at: meetingTime(m.offset, m.hour),
      duration_minutes: m.duration,
      source: "sample",
      summary: m.summary,
      topics: JSON.stringify(m.topics),
      unresolved_questions: JSON.stringify(m.unresolved),
      analysis_status: "analyzed",
      ai_model: "sample",
      is_sample: true,
    })),
    "id",
  );
  const M = Object.fromEntries(meetings.map((m, i) => [m.key, meetingRows[i].id])) as Record<string, string>;

  await insertMany(
    tx,
    "transcripts",
    meetings.map((m) => ({
      meeting_id: M[m.key],
      content: m.transcript,
      format: "speaker-labelled",
      word_count: m.transcript.split(/\s+/).length,
    })),
    "id",
  );
  await insertMany(
    tx,
    "meeting_participants",
    meetings.flatMap((m) => m.participants.map((p) => ({ meeting_id: M[m.key], person_id: P[p] }))),
    "meeting_id",
  );

  // Decisions ---------------------------------------------------------------------------
  const decisions = [
    { key: "d1", m: "m1", project: PR.web, off: -21, status: "active", people: ["Diego", "Sarah", "Priya", "Marcus"],
      title: "Redesign the marketing website before the Q1 campaign",
      explanation: "Paid campaign traffic should land on the new site, so the redesign is sequenced ahead of the campaign launch." },
    { key: "d2", m: "m1", project: PR.campaign, off: -21, status: "superseded", people: ["Diego", "Priya"],
      title: `Launch the Q1 campaign on ${md(-3)}`,
      explanation: "Initial launch target giving the team three weeks. Later superseded when the landing page slipped." },
    { key: "d3", m: "m2", project: PR.web, off: -15, status: "active", people: ["Sarah", "Tom", "Diego"],
      title: "Adopt the Atlas design system for all redesigned pages",
      explanation: "No one-off components on redesigned pages; navigation is migrated first because it holds most custom CSS." },
    { key: "d4", m: "m3", project: PR.northwind, off: -12, status: "active", people: ["Lena", "Diego", "Marcus"],
      title: "Deliver the Northwind portal in two phases",
      explanation: "Phase 1 is read-only dashboards for faster time to value; phase 2 adds editing and the ERP integration." },
    { key: "d5", m: "m4", project: PR.campaign, off: -8, status: "active", people: ["Diego", "Priya"],
      title: `Postpone the campaign launch to ${md(6)}`,
      explanation: "The landing page missed its deadline and the campaign should not send traffic to the old page." },
    { key: "d6", m: "m5", project: PR.campaign, off: -5, status: "active", people: ["Priya", "Diego", "Sarah"],
      title: "Lead the campaign with the self-serve trial offer",
      explanation: "A trial fits the new landing page better than a discount and avoids committing to unapproved pricing." },
    { key: "d7", m: "m6", project: PR.web, off: -1, status: "active", people: ["Diego", "Sarah", "Tom"],
      title: "Ship the landing page before the campaign; other pages follow",
      explanation: "Narrows the redesign scope needed for launch after the landing page deadline moved twice." },
  ] as const;
  const decisionRows = await insertMany<{ id: string }>(
    tx,
    "decisions",
    decisions.map((x) => ({
      workspace_id: workspaceId,
      meeting_id: M[x.m],
      project_id: x.project,
      title: x.title,
      explanation: x.explanation,
      status: x.status,
      involved_person_ids: x.people.map((p) => P[p as keyof typeof P]),
      decided_on: d(x.off),
    })),
    "id",
  );
  const D = Object.fromEntries(decisions.map((x, i) => [x.key, decisionRows[i].id])) as Record<string, string>;

  // Commitments -------------------------------------------------------------------------
  type CSeed = {
    key: string; m: string; owner: keyof typeof P; project: string; decision?: string; previous?: string;
    statement: string; normalized: string; due: number; dueText: string;
    status: "open" | "in_progress" | "fulfilled" | "abandoned"; evidence?: string; completedOffset?: number;
  };
  const commitments: CSeed[] = [
    { key: "c1", m: "m1", owner: "Priya", project: PR.campaign, decision: "d2", statement: `I'll have the campaign brief drafted by ${wd(-17)}.`,
      normalized: "Draft the Q1 campaign brief", due: -17, dueText: wd(-17), status: "fulfilled",
      evidence: "Priya said in the Weekly Product Sync that the brief has been in the shared drive since the previous week.", completedOffset: -8 },
    { key: "c2", m: "m1", owner: "Diego", project: PR.campaign, statement: `I'll finalize the Q1 roadmap and share it with everyone by ${wd(-16)}.`,
      normalized: "Finalize and share the Q1 roadmap", due: -16, dueText: wd(-16), status: "fulfilled",
      evidence: "Diego said in the Weekly Product Sync that he shared the roadmap on Monday.", completedOffset: -8 },
    { key: "c3", m: "m1", owner: "Marcus", project: PR.web, decision: "d1", statement: `I'll set up the staging environment for the new site by next ${wd(-14)}.`,
      normalized: "Set up the staging environment for the redesigned site", due: -14, dueText: `next ${wd(-14)}`, status: "fulfilled",
      evidence: "Marcus confirmed in the Website Redesign Sync that staging is live.", completedOffset: -15 },
    { key: "c4", m: "m2", owner: "Sarah", project: PR.web, decision: "d3", statement: `I'll finish the landing page redesign by ${wd(-13)}.`,
      normalized: "Finish the landing page redesign", due: 2, dueText: wd(-13), status: "in_progress" },
    { key: "c5", m: "m2", owner: "Tom", project: PR.web, decision: "d3", statement: `I'll migrate the navigation components to Atlas by ${wd(-10)}.`,
      normalized: "Migrate navigation components to Atlas", due: -10, dueText: wd(-10), status: "fulfilled",
      evidence: "Sarah reported in the Campaign Launch Review that Tom finished the navigation migration.", completedOffset: -5 },
    { key: "c6", m: "m3", owner: "Lena", project: PR.northwind, decision: "d4", statement: `I'll send Northwind the revised statement of work by ${wd(-10)}.`,
      normalized: "Send Northwind the revised statement of work", due: -10, dueText: wd(-10), status: "fulfilled",
      evidence: "Marked complete manually by the team.", completedOffset: -10 },
    { key: "c7", m: "m3", owner: "Marcus", project: PR.northwind, decision: "d4", statement: `We'll have a clickable portal prototype to Northwind by ${wd(-4)}, the ${ord(-4)}.`,
      normalized: "Deliver a clickable portal prototype to Northwind (client promise)", due: -4, dueText: `${wd(-4)} ${md(-4)}`, status: "open" },
    { key: "c8", m: "m4", owner: "Priya", project: PR.campaign, decision: "d5", previous: "c1", statement: `I'll deliver the final campaign assets by ${wd(-2)}.`,
      normalized: "Deliver the final campaign assets", due: -2, dueText: wd(-2), status: "in_progress" },
    { key: "c9", m: "m4", owner: "Marcus", project: PR.web, statement: `The API integration with the CRM will be done by ${wd(3)} ${md(3)}.`,
      normalized: "Complete the CRM API integration for lead capture", due: 3, dueText: `${wd(3)} ${md(3)}`, status: "in_progress" },
    { key: "c10", m: "m5", owner: "Diego", project: PR.pricing, statement: `I'll bring a pricing proposal for the new tiers by ${wd(1)}.`,
      normalized: "Bring a pricing proposal for the new tiers", due: 1, dueText: wd(1), status: "open" },
    { key: "c11", m: "m5", owner: "Priya", project: PR.campaign, decision: "d6", previous: "c8", statement: `I'll have the final campaign copy ready for review by ${wd(2)}.`,
      normalized: "Have the final campaign copy ready for review", due: 2, dueText: wd(2), status: "open" },
    { key: "c12", m: "m6", owner: "Tom", project: PR.web, decision: "d7", previous: "c4", statement: `I'll run accessibility QA on the landing page by ${wd(3)}.`,
      normalized: "Run accessibility QA on the landing page", due: 3, dueText: wd(3), status: "open" },
    { key: "c13", m: "m6", owner: "Sarah", project: PR.pricing, statement: `I'll hand off the pricing page design to Tom by ${wd(4)}.`,
      normalized: "Hand off the pricing page design to Tom", due: 4, dueText: wd(4), status: "open" },
  ];

  const C: Record<string, string> = {};
  for (const c of commitments) {
    const [row] = await tx.query<{ id: string }>(
      `INSERT INTO commitments (workspace_id, meeting_id, project_id, decision_id, owner_person_id, previous_commitment_id,
                                original_statement, normalized, due_date, due_text, status, completion_evidence, completed_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
      [
        workspaceId, M[c.m], c.project, c.decision ? D[c.decision] : null, P[c.owner], c.previous ? C[c.previous] : null,
        c.statement, c.normalized, d(c.due), c.dueText, c.status, c.evidence ?? null,
        c.completedOffset !== undefined ? meetingTime(c.completedOffset, 18) : null,
        meetingTime(meetings.find((m) => m.key === c.m)!.offset, 18),
      ],
    );
    C[c.key] = row.id;
  }

  // Cross-meeting memory: where each commitment came up again --------------------------------
  const mentions: Record<string, unknown>[] = commitments.map((c) => ({
    commitment_id: C[c.key], meeting_id: M[c.m], kind: "origin", statement: c.statement, previous_due_date: null, new_due_date: null,
  }));
  const extra = [
    { c: "c3", m: "m2", kind: "fulfilled", statement: "Marcus Bell: Staging is live as of yesterday." },
    { c: "c1", m: "m4", kind: "fulfilled", statement: "Priya Raman: The campaign brief is done, it's in the shared drive since last week." },
    { c: "c2", m: "m4", kind: "fulfilled", statement: "Diego Alvarez: I shared the roadmap on Monday, as promised." },
    { c: "c4", m: "m4", kind: "deadline_changed", statement: `Sarah Chen: Honestly, it's not done... I'll get the landing page finished by ${wd(-6)}.`, prev: -13, next: -6 },
    { c: "c5", m: "m4", kind: "progress", statement: "Tom Becker: Navigation migration is about halfway done." },
    { c: "c8", m: "m5", kind: "progress", statement: "Priya Raman: The campaign assets are about sixty percent done." },
    { c: "c5", m: "m5", kind: "fulfilled", statement: "Sarah Chen: Tom finished the navigation migration yesterday." },
    { c: "c4", m: "m6", kind: "deadline_changed", statement: `Sarah Chen: About eighty percent there... I'll have it finished by ${wd(2)}.`, prev: -6, next: 2 },
    { c: "c7", m: "m6", kind: "blocked", statement: "Marcus Bell: The Northwind prototype has slipped. We're blocked on API credentials from their side." },
  ];
  for (const e of extra) {
    mentions.push({
      commitment_id: C[e.c], meeting_id: M[e.m], kind: e.kind, statement: e.statement,
      previous_due_date: e.prev !== undefined ? d(e.prev) : null, new_due_date: e.next !== undefined ? d(e.next) : null,
    });
  }
  await insertMany(tx, "commitment_mentions", mentions, "id");

  // Tasks -------------------------------------------------------------------------------
  const tasks = [
    { c: "c4", m: "m2", owner: "Sarah", project: PR.web, title: "Finish landing page hero and pricing sections", due: 2, priority: "urgent", status: "in_progress" },
    { c: "c7", m: "m3", owner: "Marcus", project: PR.northwind, title: "Build clickable Northwind portal prototype", due: -4, priority: "urgent", status: "blocked",
      description: "Blocked: waiting on API credentials from Northwind." },
    { c: "c7", m: "m6", owner: "Lena", project: PR.northwind, title: "Tell Northwind the prototype date has slipped and request API credentials", due: 0, priority: "high", status: "not_started" },
    { c: "c8", m: "m4", owner: "Priya", project: PR.campaign, title: "Produce final campaign assets (ads, emails, social)", due: -2, priority: "high", status: "in_progress" },
    { c: "c9", m: "m4", owner: "Marcus", project: PR.web, title: "Connect lead capture form to CRM API", due: 3, priority: "high", status: "in_progress" },
    { c: "c10", m: "m5", owner: "Diego", project: PR.pricing, title: "Draft pricing proposal for new self-serve tiers", due: 1, priority: "high", status: "not_started" },
    { c: "c11", m: "m5", owner: "Priya", project: PR.campaign, title: "Write final campaign copy", due: 2, priority: "medium", status: "not_started" },
    { c: "c12", m: "m6", owner: "Tom", project: PR.web, title: "Accessibility QA on landing page", due: 3, priority: "medium", status: "not_started" },
    { c: "c13", m: "m6", owner: "Sarah", project: PR.pricing, title: "Hand off pricing page design", due: 4, priority: "medium", status: "not_started" },
    { c: "c5", m: "m2", owner: "Tom", project: PR.web, title: "Migrate navigation to Atlas components", due: -10, priority: "medium", status: "completed" },
    { c: "c3", m: "m1", owner: "Marcus", project: PR.web, title: "Provision staging environment", due: -14, priority: "medium", status: "completed" },
    { c: null, m: "m6", owner: null, project: PR.pricing, title: "Assign an owner for pricing page copy", due: null, priority: "medium", status: "not_started",
      description: "Raised in two meetings with no owner yet." },
  ];
  await insertMany(
    tx,
    "tasks",
    tasks.map((t) => ({
      workspace_id: workspaceId,
      meeting_id: M[t.m],
      commitment_id: t.c ? C[t.c] : null,
      project_id: t.project,
      owner_person_id: t.owner ? P[t.owner as keyof typeof P] : null,
      title: t.title,
      description: (t as { description?: string }).description ?? null,
      due_date: t.due === null ? null : d(t.due),
      priority: t.priority,
      status: t.status,
      completed_at: t.status === "completed" ? meetingTime(t.due ?? 0, 18) : null,
    })),
    "id",
  );

  // Activity ----------------------------------------------------------------------------
  const activity = [
    ...meetings.map((m) => ({ off: m.offset, hour: m.hour + 1, actor: "system", action: "meeting.analyzed", type: "meeting", id: M[m.key],
      summary: `Sample meeting "${m.title}" added with its decisions and commitments` })),
    { off: -8, hour: 18, actor: "user", action: "commitment.fulfilled", type: "commitment", id: C.c1, summary: "Campaign brief marked fulfilled" },
    { off: -5, hour: 18, actor: "user", action: "commitment.fulfilled", type: "commitment", id: C.c5, summary: "Navigation migration marked fulfilled" },
    { off: -1, hour: 17, actor: "user", action: "commitment.deadline_changed", type: "commitment", id: C.c4, summary: `Landing page deadline moved to ${md(2)} (second change)` },
  ];
  await insertMany(
    tx,
    "activity_logs",
    activity.map((a) => ({
      workspace_id: workspaceId, actor: a.actor, action: a.action, entity_type: a.type, entity_id: a.id, summary: a.summary,
      metadata: JSON.stringify({ sample: true }), created_at: meetingTime(a.off, a.hour),
    })),
    "id",
  );
}
