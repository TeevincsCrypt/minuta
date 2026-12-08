"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, ChevronRight, Sparkles } from "lucide-react";
import { Avatar, Button, Card, CardHeader, ErrorNote, Input, Label, PageHeader, Select, Textarea } from "@/components/ui";
import { useWorkspace } from "@/components/app-shell";
import { api, refreshAll, useApi } from "@/lib/client";
import { cn, timeAgo } from "@/lib/utils";
import type { Person, Project } from "@/lib/types";

export default function NewBriefingPage() {
  const router = useRouter();
  const me = useWorkspace();
  const { data: dir } = useApi<{ people: Person[]; projects: Project[] }>("/api/people");
  const { data: past } = useApi<{ briefings: { id: string; title: string; created_at: string; headline: string }[] }>("/api/meeting-briefing");
  const [title, setTitle] = React.useState("");
  const [project, setProject] = React.useState("");
  const [people, setPeople] = React.useState<string[]>([]);
  const [notes, setNotes] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);

  const toggle = (id: string) => setPeople((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ briefing: { id: string } }>("/api/meeting-briefing", {
        method: "POST",
        json: { title, project_id: project || null, participant_ids: people, notes: notes || undefined },
      });
      refreshAll();
      router.push(`/app/briefings/${res.briefing.id}`);
    } catch (err) {
      setError(err);
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl animate-fade-in">
      <PageHeader
        title="Prepare a meeting briefing"
        description="Tell MINUTA what’s coming up. It gathers outstanding commitments, earlier decisions, open questions and slipping deadlines for those people and that project, then suggests an agenda."
      />
      <Card className="p-4 sm:p-5">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
            <div>
              <Label htmlFor="bt">Upcoming meeting</Label>
              <Input id="bt" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Website redesign weekly" required maxLength={200} />
            </div>
            <div>
              <Label htmlFor="bp">Project</Label>
              <Select id="bp" value={project} onChange={(e) => setProject(e.target.value)}>
                <option value="">Any project</option>
                {dir?.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <Label hint="optional">Attendees</Label>
            <div className="flex flex-wrap gap-1.5">
              {dir?.people.map((p) => {
                const on = people.includes(p.id);
                return (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => toggle(p.id)}
                    aria-pressed={on}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2.5 text-xs transition-colors",
                      on ? "border-ink bg-ink text-bg" : "border-line bg-surface hover:border-line-strong",
                    )}
                  >
                    <Avatar name={p.name} color={p.color} size={20} />
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <Label htmlFor="bn" hint="optional">
              Anything specific to cover?
            </Label>
            <Textarea id="bn" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={2000} placeholder="e.g. We need to confirm the launch date with the client" />
          </div>
          {error ? <ErrorNote error={error} /> : null}
          <div className="flex items-center justify-end gap-3">
            {loading && <span className="text-xs text-ink-3">Reviewing your meeting history via Netlify AI Gateway…</span>}
            <Button type="submit" variant="primary" loading={loading} disabled={me ? !me.capabilities.ai : false}>
              <Sparkles /> Prepare briefing
            </Button>
          </div>
          {me && !me.capabilities.ai && <p className="text-right text-xs text-ink-4">AI Gateway isn’t configured on this deployment.</p>}
        </form>
      </Card>

      {past && past.briefings.length > 0 && (
        <Card className="mt-5">
          <CardHeader title="Previous briefings" icon={<CalendarClock />} />
          <div className="divide-y divide-line border-t border-line">
            {past.briefings.map((b) => (
              <Link key={b.id} href={`/app/briefings/${b.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2/60">
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-medium">{b.title}</div>
                  <p className="truncate text-xs text-ink-4">{b.headline}</p>
                </div>
                <span className="shrink-0 text-xs text-ink-4">{timeAgo(b.created_at)}</span>
                <ChevronRight className="size-4 text-ink-4" />
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
