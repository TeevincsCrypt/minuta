"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { DemoButton, Logo } from "@/components/brand";
import { Button, Card, ErrorNote, Input, Label } from "@/components/ui";
import { api } from "@/lib/client";

export default function StartPage() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [you, setYou] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);

  return (
    <div className="hero-bg flex min-h-screen flex-col">
      <header className="mx-auto flex h-14 w-full max-w-5xl items-center px-5">
        <Link href="/">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 px-5 pb-20 md:grid-cols-2">
        <div>
          <h1 className="font-display text-5xl font-extrabold leading-[1.05] tracking-[-0.03em]">Start your workspace.</h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-3">
            Create a private workspace for your team’s meetings. Add your first transcript and MINUTA will extract decisions, commitments and tasks for you to review.
          </p>
          <ul className="mt-6 space-y-2 text-[13px] text-ink-2">
            <li>• No sign-up or payment. Your browser keeps a private session.</li>
            <li>• Data is stored in Netlify Database and can be deleted at any time.</li>
            <li>• Prefer to look around first? The demo has six meetings of sample history.</li>
          </ul>
        </div>
        <Card className="p-6">
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setLoading(true);
              setError(null);
              try {
                await api("/api/workspaces", { method: "POST", json: { name: name.trim(), display_name: you.trim() || undefined } });
                router.push("/app/meetings/new?first=1");
              } catch (err) {
                setError(err);
                setLoading(false);
              }
            }}
          >
            <div>
              <Label htmlFor="ws">Workspace name</Label>
              <Input id="ws" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Product team" autoFocus />
            </div>
            <div>
              <Label htmlFor="you" hint="Optional">Your name</Label>
              <Input id="you" maxLength={60} value={you} onChange={(e) => setYou(e.target.value)} placeholder="Used in your daily briefing" />
            </div>
            <ErrorNote error={error} />
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading} disabled={!name.trim()}>
              Create workspace <ArrowRight />
            </Button>
          </form>
          <div className="my-5 flex items-center gap-3 text-xs text-ink-4">
            <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
          </div>
          <DemoButton size="lg" className="w-full" withArrow>
            Explore the demo workspace
          </DemoButton>
        </Card>
      </main>
    </div>
  );
}
