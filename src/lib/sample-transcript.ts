// A follow-up transcript for the Acme Studio demo. It deliberately references commitments that already
// exist in the sample workspace (landing page, Northwind prototype, campaign assets, CRM integration)
// so judges can watch MINUTA link a new conversation to earlier promises.

function weekday(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-US", { weekday: "long" });
}

export function sampleTranscript() {
  return `Sarah Chen: Okay, let's get started. This is the launch readiness check for the website. Marcus, Priya, Tom and Lena are here.
Sarah Chen: Quick update from me first on the landing page. The hero and pricing sections are done and merged. Honestly the landing page redesign is finished, it went to staging this morning.
Tom Becker: I saw it. I started the accessibility QA on it yesterday, I found two contrast issues on the pricing cards. I'll have the full QA report done by ${weekday(2)}.
Marcus Bell: On the CRM integration, the lead capture form is connected in staging, but the CRM vendor changed their auth. I need another week, so realistically the CRM API integration will be done next ${weekday(8)}.
Sarah Chen: That's the second time that one has moved, right? Let's make sure it doesn't slip again.
Marcus Bell: Fair. I'll flag it on ${weekday(4)} if anything is still blocked.
Lena Okafor: Northwind. We still don't have the API credentials from their IT team, so the clickable prototype is still blocked. I told their PM the date slipped. They asked for a new date.
Marcus Bell: If they send credentials by ${weekday(1)}, I can get them the prototype by ${weekday(7)}.
Lena Okafor: Okay. I'll confirm that new date with Northwind today and chase their IT lead for the credentials.
Priya Raman: Campaign assets: the ads and emails are done, social is still in progress. I'll deliver the remaining social assets by ${weekday(2)}.
Sarah Chen: Decision then: we launch the new website on ${weekday(9)}, not before, so the QA fixes and CRM integration are in.
Tom Becker: Agreed. And let's decide that the pricing cards use the new high-contrast palette across the site.
Sarah Chen: Yes, decided. Who owns the launch announcement email?
Priya Raman: I'll write the launch announcement email and have a draft by ${weekday(5)}.
Sarah Chen: Great. One open question: do we redirect the old /plans URL or keep it alive for existing customers? We need to figure that out before launch.
Sarah Chen: Thanks everyone.`;
}

export const SAMPLE_MEETING = {
  title: "Website Launch Readiness",
  meeting_type: "project_sync",
  participants: ["Sarah Chen", "Marcus Bell", "Priya Raman", "Tom Becker", "Lena Okafor"],
  duration_minutes: 30,
};
