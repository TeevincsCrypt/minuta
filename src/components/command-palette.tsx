"use client";
import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { CalendarDays, CircleCheckBig, CornerDownLeft, Gavel, ListChecks, Search, Sparkles, User } from "lucide-react";
import { useApi } from "@/lib/client";
import { cn } from "@/lib/utils";
import { useInspector } from "./inspector";
import { useAppUI } from "./app-shell";

type Result = { type: "meeting" | "decision" | "commitment" | "task" | "person"; id: string; title: string; meta: string | null; status: string | null };

const ICON = { meeting: CalendarDays, decision: Gavel, commitment: CircleCheckBig, task: ListChecks, person: User };

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [activeState, setActiveState] = React.useState({ key: "", index: 0 });
  const router = useRouter();
  const inspector = useInspector();
  const { openAssistant } = useAppUI();
  const setOpen = (o: boolean) => {
    if (!o) {
      setQ("");
      setDebounced("");
    }
    onOpenChange(o);
  };

  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 160);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isLoading } = useApi<{ results: Result[] }>(debounced.length >= 2 ? `/api/search?q=${encodeURIComponent(debounced)}` : null);
  const results = data?.results ?? [];
  const items: { key: string; label: string; meta?: string; icon: React.ElementType; run: () => void }[] = [
    ...(debounced.length >= 2
      ? [{ key: "ask", label: `Ask MINUTA: “${debounced}”`, icon: Sparkles, run: () => openAssistant(debounced) }]
      : []),
    ...results.map((r) => ({
      key: `${r.type}:${r.id}`,
      label: r.title,
      meta: [r.type, r.meta, r.status?.replace("_", " ")].filter(Boolean).join(" · "),
      icon: ICON[r.type],
      run: () => {
        if (r.type === "meeting") router.push(`/app/meetings/${r.id}`);
        else if (r.type === "person") router.push(`/app/commitments?owner=${r.id}`);
        else inspector.open(r.type, r.id);
      },
    })),
  ];
  // Selection resets whenever the result set changes.
  const resultKey = `${debounced}|${results.length}`;
  const active = activeState.key === resultKey ? activeState.index : 0;
  const setActive = (update: number | ((i: number) => number)) =>
    setActiveState({ key: resultKey, index: typeof update === "function" ? update(active) : update });

  const choose = (i: number) => {
    const item = items[i];
    if (!item) return;
    setOpen(false);
    item.run();
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-[14vh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-line bg-surface shadow-pop outline-none animate-fade-in">
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <Dialog.Description className="sr-only">Search meetings, decisions, commitments, tasks and people</Dialog.Description>
          <div className="flex items-center gap-2 border-b border-line px-4">
            <Search className="size-4 text-ink-4" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, items.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  choose(active);
                }
              }}
              placeholder="Search meetings, decisions, commitments, people…"
              className="h-12 flex-1 bg-transparent text-[14px] text-ink placeholder:text-ink-4 focus:outline-none"
            />
          </div>
          <div className="scrollbar-thin max-h-[360px] overflow-y-auto p-1.5">
            {debounced.length < 2 ? (
              <p className="px-3 py-6 text-center text-[13px] text-ink-4">Type at least two characters. Press Enter on “Ask MINUTA” to ask the memory assistant.</p>
            ) : items.length === 1 && !isLoading ? (
              <>
                <Row item={items[0]} active={active === 0} onClick={() => choose(0)} />
                <p className="px-3 py-4 text-center text-[13px] text-ink-4">No matching records.</p>
              </>
            ) : (
              items.map((item, i) => <Row key={item.key} item={item} active={i === active} onClick={() => choose(i)} onHover={() => setActive(i)} />)
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Row({ item, active, onClick, onHover }: { item: { label: string; meta?: string; icon: React.ElementType }; active: boolean; onClick: () => void; onHover?: () => void }) {
  const Icon = item.icon;
  return (
    <button onClick={onClick} onMouseMove={onHover} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left", active && "bg-surface-2")}>
      <Icon className="size-4 shrink-0 text-ink-3" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-ink">{item.label}</span>
        {item.meta && <span className="block truncate text-xs capitalize text-ink-4">{item.meta}</span>}
      </span>
      {active && <CornerDownLeft className="size-3.5 text-ink-4" />}
    </button>
  );
}
