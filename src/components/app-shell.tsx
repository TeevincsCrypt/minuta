"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Popover from "@radix-ui/react-popover";
import {
  Bell,
  BrainCircuit,
  CalendarClock,
  Check,
  ChevronsUpDown,
  CircleCheckBig,
  FileBarChart,
  Gavel,
  LayoutDashboard,
  ListChecks,
  Home,
  LogIn,
  LogOut,
  Menu,
  Network,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  UserPlus,
  Users,
  Video,
  X,
} from "lucide-react";
import { DemoButton, Logo, LogoMark } from "./brand";
import { ThemeToggle } from "./theme-toggle";
import { Avatar, Button, Card, ToastProvider, useToast } from "./ui";
import { mutate as clearCache } from "swr";
import { api, refreshAll, useApi } from "@/lib/client";
import { cn, formatDate, timeAgo } from "@/lib/utils";
import { InspectorProvider, useInspector } from "./inspector";
import { AssistantSheet } from "./assistant";
import { CommandPalette } from "./command-palette";

type Me = {
  user: { id: string; display_name: string; email: string | null; is_guest: boolean };
  workspace: { id: string; name: string; is_demo: boolean; role: string };
  workspaces: { id: string; name: string; is_demo: boolean }[];
  capabilities: { ai: boolean; transcription: boolean };
};

const WorkspaceContext = React.createContext<Me | null>(null);
export const useWorkspace = () => React.useContext(WorkspaceContext);

const UIContext = React.createContext<{ openAssistant: (question?: string) => void; openSearch: () => void }>({
  openAssistant: () => {},
  openSearch: () => {},
});
export const useAppUI = () => React.useContext(UIContext);

const NAV = [
  { href: "/app", label: "Overview", icon: LayoutDashboard },
  { href: "/app/meetings", label: "Meetings", icon: Video },
  { href: "/app/memory", label: "AI Memory", icon: BrainCircuit },
  { href: "/app/commitments", label: "Commitments", icon: CircleCheckBig },
  { href: "/app/decisions", label: "Decisions", icon: Gavel },
  { href: "/app/tasks", label: "Tasks", icon: ListChecks },
  { href: "/app/graph", label: "Commitment Graph", icon: Network },
  { href: "/app/reports", label: "Reports", icon: FileBarChart },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data, error, isLoading } = useApi<Me>("/api/me", { shouldRetryOnError: false });
  if (isLoading && !data) return <ShellSkeleton />;
  if (error || !data?.workspace) return <NoWorkspace />;
  return (
    <ToastProvider>
      <WorkspaceContext.Provider value={data}>
        <InspectorProvider>
          <ShellFrame me={data}>{children}</ShellFrame>
        </InspectorProvider>
      </WorkspaceContext.Provider>
    </ToastProvider>
  );
}

function ShellFrame({ me, children }: { me: Me; children: React.ReactNode }) {
  // The drawer is open only for the path it was opened on, so navigating closes it.
  const [navOpenAt, setNavOpenAt] = React.useState<string | null>(null);
  const [assistant, setAssistant] = React.useState<{ open: boolean; question?: string }>({ open: false });
  const [search, setSearch] = React.useState(false);
  const pathname = usePathname();

  const mobileNav = navOpenAt === pathname;
  const setMobileNav = (open: boolean) => setNavOpenAt(open ? pathname : null);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const ui = React.useMemo(
    () => ({ openAssistant: (question?: string) => setAssistant({ open: true, question }), openSearch: () => setSearch(true) }),
    [],
  );

  return (
    <UIContext.Provider value={ui}>
      <div className="flex min-h-screen bg-bg">
        <aside className="sticky top-3 m-3 mr-0 hidden h-[calc(100vh-24px)] w-[236px] shrink-0 flex-col rounded-3xl border border-line bg-surface shadow-card lg:flex">
          <SidebarContent me={me} />
        </aside>
        {mobileNav && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-black/30" onClick={() => setMobileNav(false)} />
            <aside className="absolute inset-y-2 left-2 flex w-[264px] flex-col rounded-3xl border border-line bg-surface shadow-pop animate-fade-in">
              <SidebarContent me={me} />
            </aside>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar me={me} onMenu={() => setMobileNav(true)} />
          {me.workspace.is_demo && <DemoBanner me={me} />}
          <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
      <AssistantSheet open={assistant.open} initialQuestion={assistant.question} onOpenChange={(open) => setAssistant({ open })} />
      <CommandPalette open={search} onOpenChange={setSearch} />
    </UIContext.Provider>
  );
}

function SidebarContent({ me }: { me: Me }) {
  const pathname = usePathname();
  return (
    <>
      <div className="flex h-16 items-center px-5">
        <Link href="/app" aria-label="MINUTA overview">
          <Logo />
        </Link>
      </div>
      <nav className="scrollbar-thin flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="Main">
        {NAV.map((item) => {
          const active = item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group flex h-9 items-center gap-2.5 rounded-xl px-3 text-[13px] font-medium text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink",
                active && "bg-accent-soft font-semibold text-accent-text hover:bg-accent-soft hover:text-accent-text",
              )}
            >
              <item.icon className={cn("size-4 shrink-0", active ? "text-accent-text" : "text-ink-4 group-hover:text-ink-2")} />
              {item.label}
              {item.href === "/app/commitments" && <OverdueCount />}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-2 p-3">
        <Link
          href="/app/briefings/new"
          className="clay flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-[13px] text-white transition-transform hover:-translate-y-0.5"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-white/20">
            <CalendarClock className="size-4" />
          </span>
          <div className="min-w-0">
            <div className="font-semibold">Prepare a briefing</div>
            <div className="truncate text-[11px] text-white/75">Get ready for your next meeting</div>
          </div>
        </Link>
        <div className="px-1 text-[10.5px] leading-relaxed text-ink-4">
          {me.capabilities.ai ? "AI via Netlify AI Gateway · Data in Netlify Database" : "AI Gateway not configured in this environment"}
        </div>
      </div>
    </>
  );
}

function OverdueCount() {
  const { data } = useApi<{ deadlines: { kind: string }[] }>("/api/notifications");
  const n = data?.deadlines.filter((d) => d.kind === "overdue").length ?? 0;
  if (!n) return null;
  return <span className="ml-auto rounded-full bg-bad-soft px-1.5 text-[10.5px] font-semibold tabular-nums text-bad">{n}</span>;
}

function TopBar({ me, onMenu }: { me: Me; onMenu: () => void }) {
  const { openAssistant, openSearch } = useAppUI();
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 bg-bg/80 px-3 backdrop-blur-md sm:px-5 lg:px-8">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Open navigation">
        <Menu />
      </Button>
      <span className="lg:hidden">
        <LogoMark />
      </span>
      <WorkspaceSwitcher me={me} />
      <button
        onClick={openSearch}
        className="ml-auto flex h-9 w-full max-w-[300px] items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-[13px] text-ink-4 shadow-card transition-colors hover:border-line-strong max-sm:w-8 max-sm:justify-center max-sm:px-0"
        aria-label="Search"
      >
        <Search className="size-3.5 shrink-0" />
        <span className="flex-1 text-left max-sm:hidden">Search meetings, commitments…</span>
        <kbd className="rounded-md border border-line px-1.5 font-mono text-[10px] max-sm:hidden">⌘K</kbd>
      </button>
      <Notifications />
      <Button variant="primary" size="md" onClick={() => openAssistant()} className="h-9 max-sm:px-2.5">
        <Sparkles />
        <span className="max-sm:hidden">Ask MINUTA</span>
      </Button>
      <ThemeToggle />
      <ProfileMenu me={me} />
    </header>
  );
}

function WorkspaceSwitcher({ me }: { me: Me }) {
  const router = useRouter();
  const switchTo = async (id: string) => {
    await api("/api/workspaces/switch", { method: "POST", json: { id } });
    await refreshAll();
    router.push("/app");
  };
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className="flex h-9 min-w-0 items-center gap-2 rounded-full border border-line bg-surface pl-1.5 pr-3 text-[13px] font-semibold text-ink shadow-card hover:border-line-strong">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-[10.5px] font-bold text-accent-ink">{me.workspace.name[0]?.toUpperCase()}</span>
          <span className="max-w-[160px] truncate sm:max-w-[220px]">{me.workspace.name}</span>
          <ChevronsUpDown className="size-3.5 text-ink-4" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={6} className="z-50 min-w-[240px] rounded-2xl border border-line bg-surface p-1.5 shadow-pop animate-fade-in">
          <DropdownMenu.Label className="px-2 py-1.5 text-[11px] font-medium text-ink-4">Workspaces</DropdownMenu.Label>
          {me.workspaces.map((w) => (
            <DropdownMenu.Item
              key={w.id}
              onSelect={() => w.id !== me.workspace.id && switchTo(w.id)}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] outline-none data-[highlighted]:bg-surface-2"
            >
              <span className="flex size-5 items-center justify-center rounded-full bg-surface-3 text-[10px] font-bold">{w.name[0]?.toUpperCase()}</span>
              <span className="flex-1 truncate">{w.name}</span>
              {w.is_demo && <span className="text-[10px] text-ink-4">Demo</span>}
              {w.id === me.workspace.id && <Check className="size-3.5" />}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item asChild className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] outline-none data-[highlighted]:bg-surface-2">
            <Link href={me.user.is_guest ? "/signup" : "/start"}>
              <Plus className="size-3.5" /> {me.user.is_guest ? "Create an account" : "New workspace"}
            </Link>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

type Notif = {
  deadlines: { id: string; title: string; due_date: string; owner: string | null; kind: "overdue" | "due_soon" }[];
  blocked: { id: string; title: string }[];
  activity: { id: string; summary: string; created_at: string; entity_type: string; entity_id: string | null }[];
};

function Notifications() {
  const { data } = useApi<Notif>("/api/notifications");
  const inspector = useInspector();
  const count = (data?.deadlines.length ?? 0) + (data?.blocked.length ?? 0);
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Notifications${count ? ` (${count})` : ""}`} className="relative">
          <Bell />
          {count > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-bad ring-2 ring-bg" />}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="z-50 w-[340px] rounded-2xl border border-line bg-surface shadow-pop animate-fade-in">
          <div className="border-b border-line px-4 py-3 text-[13px] font-semibold">Notifications</div>
          <div className="scrollbar-thin max-h-[420px] overflow-y-auto p-1.5">
            {!data || count + data.activity.length === 0 ? (
              <p className="px-3 py-6 text-center text-[13px] text-ink-3">You’re all caught up.</p>
            ) : (
              <>
                {data.deadlines.map((d) => (
                  <Popover.Close asChild key={d.id}>
                    <button onClick={() => inspector.open("commitment", d.id)} className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-surface-2">
                      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", d.kind === "overdue" ? "bg-bad" : "bg-warn")} />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium">{d.title}</span>
                        <span className="text-xs text-ink-3">
                          {d.kind === "overdue" ? "Overdue since" : "Due"} {formatDate(d.due_date)}
                          {d.owner ? ` · ${d.owner}` : ""}
                        </span>
                      </span>
                    </button>
                  </Popover.Close>
                ))}
                {data.blocked.map((t) => (
                  <Popover.Close asChild key={t.id}>
                    <button onClick={() => inspector.open("task", t.id)} className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-surface-2">
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-warn" />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium">{t.title}</span>
                        <span className="text-xs text-ink-3">Task is blocked</span>
                      </span>
                    </button>
                  </Popover.Close>
                ))}
                {data.activity.length > 0 && <div className="px-2.5 pb-1 pt-3 text-[11px] font-medium text-ink-4">Recent AI activity</div>}
                {data.activity.map((a) => (
                  <div key={a.id} className="flex items-start gap-2.5 rounded-lg px-2.5 py-2">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-ink-4" />
                    <span className="min-w-0 text-xs text-ink-2">
                      {a.summary}
                      <span className="block text-ink-4">{timeAgo(a.created_at)}</span>
                    </span>
                  </div>
                ))}
              </>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Ends the session, drops every cached API response and returns to the website. */
function useLogout() {
  const router = useRouter();
  return async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    await clearCache(() => true, undefined, { revalidate: false });
    router.push("/");
    router.refresh();
  };
}

function ProfileMenu({ me }: { me: Me }) {
  const logout = useLogout();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent-line" aria-label="Profile menu">
          <Avatar name={me.user.display_name} color="#5c0498" size={30} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className="z-50 min-w-[220px] rounded-2xl border border-line bg-surface p-1.5 shadow-pop animate-fade-in">
          <div className="px-2 py-2">
            <div className="text-[13px] font-medium">{me.user.display_name}</div>
            <div className="truncate text-xs text-ink-4">{me.user.is_guest ? "Guest · demo session" : me.user.email}</div>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item asChild className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] outline-none data-[highlighted]:bg-surface-2">
            <Link href="/app/settings">
              <Settings className="size-3.5" /> Settings
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] outline-none data-[highlighted]:bg-surface-2">
            <Link href="/app/settings#people">
              <Users className="size-3.5" /> People & projects
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] outline-none data-[highlighted]:bg-surface-2">
            <Link href="/">
              <Home className="size-3.5" /> Back to website
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          {me.user.is_guest ? (
            <>
              <DropdownMenu.Item asChild className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] font-medium text-accent-text outline-none data-[highlighted]:bg-accent-soft">
                <Link href="/signup">
                  <UserPlus className="size-3.5" /> Create an account
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Item asChild className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] outline-none data-[highlighted]:bg-surface-2">
                <Link href="/login">
                  <LogIn className="size-3.5" /> Log in
                </Link>
              </DropdownMenu.Item>
            </>
          ) : (
            <DropdownMenu.Item
              onSelect={() => void logout()}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] outline-none data-[highlighted]:bg-surface-2"
            >
              <LogOut className="size-3.5" /> Log out
            </DropdownMenu.Item>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function DemoBanner({ me }: { me: Me }) {
  const [hidden, setHidden] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);
  const toast = useToast();
  const router = useRouter();
  if (hidden) return null;
  return (
    <div className="mx-3 flex items-center gap-3 rounded-2xl border border-accent-line/20 bg-accent-soft/70 px-4 py-2 text-xs text-ink-2 sm:mx-5 lg:mx-8">
      <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-ink">Demo</span>
      <span className="min-w-0 flex-1">
        Sample workspace “Acme Studio” — a private copy for you. Meetings marked <b>Sample</b> are sample data; everything you add is analysed live and saved.
        {me.user.is_guest && (
          <>
            {" "}
            <Link href="/signup" className="font-semibold text-accent-text hover:underline">
              Create an account
            </Link>{" "}
            to keep it and start your own workspace.
          </>
        )}
      </span>
      <button
        className="hidden items-center gap-1 font-medium text-ink hover:underline sm:inline-flex"
        disabled={resetting}
        onClick={async () => {
          setResetting(true);
          try {
            await api("/api/workspace/reset-demo", { method: "POST" });
            await refreshAll();
            router.push("/app");
            toast("Demo workspace reset to fresh sample data");
          } catch (e) {
            toast(e instanceof Error ? e.message : "Reset failed", "error");
          } finally {
            setResetting(false);
          }
        }}
      >
        <RotateCcw className="size-3" /> {resetting ? "Resetting…" : "Reset demo"}
      </button>
      <button onClick={() => setHidden(true)} aria-label="Dismiss" className="text-ink-3 hover:text-ink">
        <X className="size-3.5" />
      </button>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-screen">
      <div className="m-3 hidden w-[236px] rounded-3xl border border-line bg-surface lg:block" />
      <div className="flex-1 p-8">
        <div className="skeleton mb-4 h-6 w-48" />
        <div className="skeleton h-40 w-full" />
      </div>
    </div>
  );
}

function NoWorkspace() {
  // /api/workspaces answers without a workspace, so a signed-in account with none can be told apart from a visitor.
  const { data } = useApi<{ user: { is_guest: boolean; display_name: string } | null }>("/api/workspaces");
  const account = data?.user && !data.user.is_guest ? data.user : null;
  const logout = useLogout();
  return (
    <div className="hero-bg flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md rounded-[28px] p-8 text-center shadow-pop">
        <div className="flex justify-center">
          <LogoMark size={44} />
        </div>
        <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight">{account ? `Welcome back, ${account.display_name.split(" ")[0]}` : "Welcome to MINUTA"}</h1>
        <p className="mt-2 text-[13px] text-ink-3">
          {account ? "You don’t have a workspace yet. Create one, or open the sample workspace to explore." : "Open the sample workspace to explore (no account needed), or sign in to your own."}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          {account ? (
            <>
              <Button asChild variant="primary" size="lg">
                <Link href="/start">Create a workspace</Link>
              </Button>
              <DemoButton size="lg" className="w-full">Explore the demo</DemoButton>
              <Button variant="ghost" size="lg" onClick={() => void logout()}>Log out</Button>
            </>
          ) : (
            <>
              <DemoButton variant="primary" size="lg" className="w-full">Explore the demo</DemoButton>
              <Button asChild size="lg">
                <Link href="/login">Log in</Link>
              </Button>
              <Link href="/signup" className="mt-1 text-[13px] font-semibold text-accent-text hover:underline">
                Create an account
              </Link>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
