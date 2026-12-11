"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { DemoButton, Logo, LogoMark } from "./brand";
import { ThemeToggle } from "./theme-toggle";
import { Button, ErrorNote, Input, Label } from "./ui";
import { api } from "@/lib/client";

/** Shared frame for the sign-up, log-in and new-workspace pages. */
export function AuthFrame({ title, subtitle, children, aside }: { title: string; subtitle: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-bg p-2 sm:p-3">
      <div className="hero-bg relative flex min-h-[calc(100vh-16px)] flex-col overflow-hidden rounded-[28px] border border-white/80 sm:min-h-[calc(100vh-24px)] sm:rounded-[40px] dark:border-line">
        <header className="relative z-10 flex items-center justify-between px-4 py-4 sm:px-7 sm:py-5">
          <Link href="/" aria-label="MINUTA home">
            <Logo />
          </Link>
          <ThemeToggle />
        </header>
        <main className="relative z-10 mx-auto grid w-full max-w-5xl flex-1 items-center gap-12 px-5 pb-16 md:grid-cols-[1fr_420px]">
          <div className="hidden md:block">
            <div className="clay flex size-20 items-center justify-center rounded-[26px]">
              <LogoMark size={52} color="#ffffff" />
            </div>
            <h1 className="mt-8 font-display text-[52px] font-extrabold leading-[1] tracking-[-0.04em]">{title}</h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-2">{subtitle}</p>
            {aside}
          </div>
          <div className="rounded-[28px] border border-white bg-surface/90 p-6 shadow-pop backdrop-blur sm:p-8 dark:border-line">
            <h2 className="font-display text-2xl font-extrabold tracking-tight md:hidden">{title}</h2>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

function PasswordInput({ id, autoComplete, value, onChange, minLength }: { id: string; autoComplete: string; value: string; onChange: (v: string) => void; minLength?: number }) {
  const [show, setShow] = React.useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? "text" : "password"}
        required
        minLength={minLength}
        maxLength={200}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pr-10"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-4 hover:text-ink-2"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function DemoNote() {
  return (
    <div className="mt-6 flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-[12.5px] text-ink-3">
      <span>Just looking? No account needed.</span>
      <DemoButton variant="accent" size="sm">Explore the demo</DemoButton>
    </div>
  );
}

export function SignupForm() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [workspace, setWorkspace] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);
  return (
    <>
      <p className="mb-6 mt-1 text-[13px] text-ink-3 md:mt-0">Create your account and first workspace. Free, no card needed.</p>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setLoading(true);
          setError(null);
          try {
            const res = await api<{ redirect: string }>("/api/auth/signup", {
              method: "POST",
              json: { name: name.trim(), email: email.trim(), password, workspace: workspace.trim() || undefined },
            });
            router.push(res.redirect);
            router.refresh();
          } catch (err) {
            setError(err);
            setLoading(false);
          }
        }}
      >
        <div>
          <Label htmlFor="name">Your name</Label>
          <Input id="name" required maxLength={60} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Sarah Chen" autoFocus />
        </div>
        <div>
          <Label htmlFor="email">Work email</Label>
          <Input id="email" type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
        </div>
        <div>
          <Label htmlFor="password" hint="At least 8 characters">Password</Label>
          <PasswordInput id="password" autoComplete="new-password" minLength={8} value={password} onChange={setPassword} />
        </div>
        <div>
          <Label htmlFor="workspace" hint="Optional">Workspace name</Label>
          <Input id="workspace" maxLength={80} value={workspace} onChange={(e) => setWorkspace(e.target.value)} placeholder="e.g. Product team" />
        </div>
        <ErrorNote error={error} />
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
          Create account <ArrowRight />
        </Button>
        <p className="text-center text-[13px] text-ink-3">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-accent-text hover:underline">
            Log in
          </Link>
        </p>
      </form>
      <DemoNote />
    </>
  );
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);
  return (
    <>
      <p className="mb-6 mt-1 text-[13px] text-ink-3 md:mt-0">Log in to your MINUTA workspace.</p>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setLoading(true);
          setError(null);
          try {
            const res = await api<{ redirect: string }>("/api/auth/login", { method: "POST", json: { email: email.trim(), password } });
            router.push(res.redirect);
            router.refresh();
          } catch (err) {
            setError(err);
            setLoading(false);
          }
        }}
      >
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoFocus />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <PasswordInput id="password" autoComplete="current-password" value={password} onChange={setPassword} />
        </div>
        <ErrorNote error={error} />
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
          Log in <ArrowRight />
        </Button>
        <p className="text-center text-[13px] text-ink-3">
          New to MINUTA?{" "}
          <Link href="/signup" className="font-semibold text-accent-text hover:underline">
            Create an account
          </Link>
        </p>
      </form>
      <DemoNote />
    </>
  );
}

export function NewWorkspaceForm() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);
  return (
    <>
      <p className="mb-6 mt-1 text-[13px] text-ink-3 md:mt-0">Add a workspace for another team or project.</p>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setLoading(true);
          setError(null);
          try {
            await api("/api/workspaces", { method: "POST", json: { name: name.trim() } });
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
        <ErrorNote error={error} />
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
          Create workspace <ArrowRight />
        </Button>
        <p className="text-center text-[13px] text-ink-3">
          <Link href="/app" className="font-semibold text-accent-text hover:underline">
            Back to the app
          </Link>
        </p>
      </form>
    </>
  );
}
