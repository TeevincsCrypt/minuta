"use client";
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Printer, Trash2 } from "lucide-react";
import { Button, ErrorNote, Skeleton, useToast } from "@/components/ui";
import { BriefingView, type MeetingBriefing } from "@/components/briefing-view";
import { api, refreshAll, useApi } from "@/lib/client";

export default function BriefingPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data, error, mutate } = useApi<{ briefing: MeetingBriefing }>(`/api/meeting-briefing/${id}`);

  const remove = async () => {
    await api(`/api/meeting-briefing/${id}`, { method: "DELETE" });
    await refreshAll();
    toast("Briefing deleted");
    router.push("/app/briefings/new");
  };

  return (
    <div className="mx-auto max-w-4xl animate-fade-in">
      <div className="mb-3 flex items-center justify-between print:hidden">
        <Link href="/app/briefings/new" className="inline-flex items-center gap-1 text-xs text-ink-3 hover:text-ink">
          <ArrowLeft className="size-3" /> Briefings
        </Link>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => window.print()}>
            <Printer /> Print
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Delete briefing" onClick={remove}>
            <Trash2 />
          </Button>
        </div>
      </div>
      {error ? <ErrorNote error={error} onRetry={() => mutate()} /> : null}
      {!data ? (
        <div className="space-y-4">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-60 rounded-xl" />
        </div>
      ) : (
        <BriefingView b={data.briefing} />
      )}
    </div>
  );
}
