"use client";
import * as React from "react";
import { BrainCircuit, MessageSquare, Plus, Trash2 } from "lucide-react";
import { AssistantChat, useAssistant } from "@/components/assistant";
import { Button, Card, PageHeader, useToast } from "@/components/ui";
import { useWorkspace } from "@/components/app-shell";
import { api, useApi } from "@/lib/client";
import { cn, timeAgo } from "@/lib/utils";

type Conversation = { id: string; title: string; updated_at: string; message_count: number };

export default function MemoryPage() {
  const state = useAssistant();
  const me = useWorkspace();
  const toast = useToast();
  const { data, mutate } = useApi<{ conversations: Conversation[] }>("/api/assistant/conversations");
  const msgCount = state.messages.length;
  React.useEffect(() => {
    if (msgCount) mutate();
  }, [msgCount, mutate]);

  const remove = async (id: string) => {
    await api(`/api/assistant/conversations/${id}`, { method: "DELETE" });
    if (state.conversationId === id) state.reset();
    mutate();
    toast("Conversation deleted");
  };

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] min-h-[520px] flex-col animate-fade-in">
      <PageHeader
        title="AI Memory"
        description="Ask anything about your meetings. Answers come only from your recorded meetings, decisions and commitments, with numbered sources. If something isn’t in the record, MINUTA says so."
      />
      {!me?.capabilities.ai && me && (
        <Card className="mb-3 p-3 text-[13px] text-ink-3">AI Gateway isn’t configured on this deployment, so the assistant can’t answer. Search (⌘K) still works across all records.</Card>
      )}
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[240px_1fr]">
        <Card className="hidden min-h-0 flex-col overflow-hidden lg:flex">
          <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
            <span className="text-xs font-medium text-ink-3">Conversations</span>
            <Button variant="ghost" size="icon-sm" aria-label="New conversation" onClick={state.reset}>
              <Plus />
            </Button>
          </div>
          <div className="scrollbar-thin flex-1 space-y-0.5 overflow-y-auto p-1.5">
            {data?.conversations.length === 0 && <p className="px-2 py-3 text-xs text-ink-4">Your questions will be saved here.</p>}
            {data?.conversations.map((c) => (
              <div
                key={c.id}
                className={cn(
                  "group flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] hover:bg-surface-2",
                  state.conversationId === c.id && "bg-surface-2 font-medium",
                )}
              >
                <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => state.load(c.id)}>
                  <MessageSquare className="size-3.5 shrink-0 text-ink-4" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{c.title}</span>
                    <span className="block text-[11px] font-normal text-ink-4">{timeAgo(c.updated_at)}</span>
                  </span>
                </button>
                <button aria-label="Delete conversation" className="text-ink-4 opacity-0 hover:text-bad group-hover:opacity-100" onClick={() => remove(c.id)}>
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="border-t border-line p-3 text-[11px] leading-relaxed text-ink-4">
            <BrainCircuit className="mb-1 size-3.5" />
            Retrieval runs on Netlify Database full-text search; answers are written by a model via Netlify AI Gateway.
          </div>
        </Card>
        <Card className="flex min-h-0 flex-col overflow-hidden">
          <AssistantChat state={state} />
        </Card>
      </div>
    </div>
  );
}
