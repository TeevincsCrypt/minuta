"use client";
import * as React from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { ArrowUp, BrainCircuit, CalendarDays, CircleCheckBig, FileText, Gavel, Loader2, Maximize2, Plus, Sparkles } from "lucide-react";
import { AINote, Button, ErrorNote, Sheet } from "./ui";
import { api, ApiError } from "@/lib/client";
import { cn, formatDate } from "@/lib/utils";
import { useInspector } from "./inspector";
import type { AssistantMessage, Source } from "@/lib/types";

export const SUGGESTED_QUESTIONS = [
  "Which commitments are still unfinished?",
  "What did we decide about the product launch?",
  "What did we promise the client?",
  "What problems keep coming up?",
  "Who is responsible for the campaign launch?",
  "Which deadlines are approaching?",
];

export function useAssistant(initialConversationId: string | null = null) {
  const [conversationId, setConversationId] = React.useState<string | null>(initialConversationId);
  const [messages, setMessages] = React.useState<AssistantMessage[]>([]);
  const [pending, setPending] = React.useState<string | null>(null);
  const [error, setError] = React.useState<unknown>(null);

  const load = React.useCallback(async (id: string) => {
    const data = await api<{ messages: AssistantMessage[] }>(`/api/assistant/conversations/${id}`);
    setConversationId(id);
    setMessages(data.messages);
    setError(null);
  }, []);

  const ask = React.useCallback(
    async (question: string) => {
      const q = question.trim();
      if (!q || pending) return;
      setPending(q);
      setError(null);
      try {
        const data = await api<{ conversation_id: string; messages: AssistantMessage[] }>("/api/assistant", {
          method: "POST",
          json: { question: q, conversation_id: conversationId },
        });
        setConversationId(data.conversation_id);
        setMessages((m) => [...m, ...data.messages]);
      } catch (e) {
        setError(e);
      } finally {
        setPending(null);
      }
    },
    [conversationId, pending],
  );

  const reset = () => {
    setConversationId(null);
    setMessages([]);
    setError(null);
  };
  return { conversationId, messages, pending, error, ask, reset, load };
}

export function AssistantChat({ state, compact }: { state: ReturnType<typeof useAssistant>; compact?: boolean }) {
  const [input, setInput] = React.useState("");
  const endRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [state.messages.length, state.pending]);
  const submit = () => {
    if (!input.trim()) return;
    state.ask(input);
    setInput("");
  };
  const empty = state.messages.length === 0 && !state.pending;
  return (
    <div className="flex h-full flex-col">
      <div className={cn("scrollbar-thin flex-1 overflow-y-auto", compact ? "px-5 py-4" : "px-1 py-2")}>
        {empty ? (
          <div className="py-6">
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-ink">
              <BrainCircuit className="size-5" />
            </div>
            <h3 className="mt-4 font-display text-2xl font-extrabold tracking-tight">Ask your meeting memory</h3>
            <p className="mt-1 text-[13px] text-ink-3">Answers come only from meetings, decisions and commitments stored in this workspace, with sources you can open.</p>
            <div className="mt-5 grid gap-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => state.ask(q)}
                  className="rounded-lg border border-line bg-surface px-3 py-2 text-left text-[13px] text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {state.messages.map((m) => (m.role === "user" ? <UserBubble key={m.id} text={m.content} /> : <AnswerBlock key={m.id} message={m} />))}
            {state.pending && (
              <>
                <UserBubble text={state.pending} />
                <div className="flex items-center gap-2 text-[13px] text-ink-3">
                  <Loader2 className="size-3.5 animate-spin" /> Searching your meeting history…
                </div>
              </>
            )}
          </div>
        )}
        {state.error ? (
          <ErrorNote
            className="mt-4"
            error={state.error instanceof ApiError && state.error.code === "ai_unavailable" ? state.error : state.error}
          />
        ) : null}
        <div ref={endRef} />
      </div>
      <div className={cn("border-t border-line bg-surface", compact ? "p-3" : "rounded-xl border p-2 shadow-card")}>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={1}
            maxLength={1000}
            placeholder="Ask about decisions, promises, owners, deadlines…"
            className="max-h-32 min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-[13.5px] text-ink placeholder:text-ink-4 focus:outline-none"
            aria-label="Ask MINUTA"
          />
          <Button type="submit" variant="primary" size="icon" disabled={!input.trim() || Boolean(state.pending)} aria-label="Send">
            <ArrowUp />
          </Button>
        </form>
        <AINote className="px-2 pt-1">Answers are generated via Netlify AI Gateway from your stored records and cite their sources.</AINote>
      </div>
    </div>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-ink px-3.5 py-2 text-[13.5px] text-bg">{text}</div>
    </div>
  );
}

const SOURCE_ICON: Record<Source["type"], React.ReactNode> = {
  meeting: <CalendarDays />,
  transcript: <FileText />,
  decision: <Gavel />,
  commitment: <CircleCheckBig />,
  task: <CircleCheckBig />,
};

function AnswerBlock({ message }: { message: AssistantMessage }) {
  const sources = message.sources ?? [];
  const byRef = new Map(sources.map((s) => [s.ref, s]));
  const content = message.content.replace(/\[(S\d+)\]/g, (_, ref) => (byRef.has(ref) ? `[${ref}](#src-${ref})` : ""));
  return (
    <div className="animate-fade-in">
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-ink-4">
        <Sparkles className="size-3" /> MINUTA
      </div>
      <div className="prose-minuta text-[13.5px] leading-relaxed text-ink">
        <ReactMarkdown
          components={{
            a: ({ href, children }) => {
              const ref = href?.startsWith("#src-") ? href.slice(5) : null;
              const s = ref ? byRef.get(ref) : null;
              if (s) return <Citation source={s} />;
              return (
                <a href={href} className="underline" target="_blank" rel="noreferrer">
                  {children}
                </a>
              );
            },
            p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
            ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-5">{children}</ul>,
            ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-5">{children}</ol>,
            strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
            h3: ({ children }) => <h3 className="mb-1 mt-3 text-[13.5px] font-semibold">{children}</h3>,
          }}
        >
          {content}
        </ReactMarkdown>
      </div>
      {sources.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {sources.map((s) => (
            <SourceChip key={s.ref} source={s} />
          ))}
        </div>
      )}
    </div>
  );
}

function Citation({ source }: { source: Source }) {
  const inspector = useInspector();
  const cls = "mx-0.5 inline-flex h-[18px] -translate-y-px items-center rounded bg-accent-soft px-1 align-middle font-mono text-[10px] font-semibold text-accent-text hover:bg-accent hover:text-accent-ink";
  if (source.type === "commitment" || source.type === "decision") {
    return (
      <button className={cls} title={source.title} onClick={() => inspector.open(source.type as "commitment" | "decision", source.id)}>
        {source.ref.slice(1)}
      </button>
    );
  }
  return (
    <Link className={cls} title={source.title} href={`/app/meetings/${source.meeting_id ?? source.id}`}>
      {source.ref.slice(1)}
    </Link>
  );
}

function SourceChip({ source }: { source: Source }) {
  const inspector = useInspector();
  const inner = (
    <>
      <span className="font-mono text-[10px] font-semibold text-ink-4">{source.ref.slice(1)}</span>
      <span className="text-ink-3 [&_svg]:size-3">{SOURCE_ICON[source.type]}</span>
      <span className="max-w-[200px] truncate">{source.title}</span>
      {source.date && <span className="text-ink-4">{formatDate(source.date)}</span>}
    </>
  );
  const cls = "inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 text-[11.5px] text-ink-2 hover:border-line-strong";
  if (source.type === "commitment" || source.type === "decision")
    return (
      <button className={cls} onClick={() => inspector.open(source.type as "commitment" | "decision", source.id)}>
        {inner}
      </button>
    );
  return (
    <Link className={cls} href={`/app/meetings/${source.meeting_id ?? source.id}`}>
      {inner}
    </Link>
  );
}

export function AssistantSheet({ open, onOpenChange, initialQuestion }: { open: boolean; onOpenChange: (o: boolean) => void; initialQuestion?: string }) {
  const state = useAssistant();
  const asked = React.useRef<string | undefined>(undefined);
  React.useEffect(() => {
    if (open && initialQuestion && asked.current !== initialQuestion) {
      asked.current = initialQuestion;
      state.ask(initialQuestion);
    }
  }, [open, initialQuestion, state]);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      width={500}
      title={
        <span className="flex items-center gap-2">
          <Sparkles className="size-4" /> Ask MINUTA
        </span>
      }
      description={
        <span className="flex items-center gap-3">
          <button className="inline-flex items-center gap-1 hover:text-ink" onClick={state.reset}>
            <Plus className="size-3" /> New conversation
          </button>
          <Link href="/app/memory" className="inline-flex items-center gap-1 hover:text-ink" onClick={() => onOpenChange(false)}>
            <Maximize2 className="size-3" /> Open AI Memory
          </Link>
        </span>
      }
    >
      <div className="h-full">
        <AssistantChat state={state} compact />
      </div>
    </Sheet>
  );
}
