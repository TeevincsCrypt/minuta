"use client";
import * as React from "react";
import { AlertTriangle, Check, Headphones, Loader2, Mic, MonitorUp, RotateCcw, Square } from "lucide-react";
import { Button } from "./ui";
import { api, ApiError } from "@/lib/client";
import { CallRecorder, canCaptureTabAudio, canRecord, formatClock, SEGMENT_SECONDS } from "@/lib/audio";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------------------------
// Part-by-part transcription queue (used for recorded calls and for long uploaded files)
// ---------------------------------------------------------------------------------------------

export type Part = {
  index: number;
  blob: Blob;
  name: string;
  seconds: number;
  status: "queued" | "transcribing" | "done" | "failed";
  text: string;
  model?: string;
  error?: string;
};

/**
 * Transcribes audio parts one at a time, in order. Each request carries the end of the previous
 * part's text as context so names and wording stay consistent across part boundaries.
 */
export function usePartTranscriber() {
  const [parts, setParts] = React.useState<Part[]>([]);
  const ref = React.useRef<Part[]>([]);
  const chain = React.useRef<Promise<void>>(Promise.resolve());

  const commit = (next: Part[]) => {
    ref.current = next;
    setParts(next);
  };
  const patch = (index: number, p: Partial<Part>) => commit(ref.current.map((x) => (x.index === index ? { ...x, ...p } : x)));

  const run = async (index: number) => {
    const part = ref.current.find((x) => x.index === index);
    if (!part) return;
    patch(index, { status: "transcribing", error: undefined });
    const context = ref.current
      .filter((x) => x.index < index && x.text)
      .map((x) => x.text)
      .join(" ")
      .slice(-600);
    const form = new FormData();
    form.append("audio", new File([part.blob], part.name, { type: part.blob.type }));
    form.append("part", "1");
    if (context) form.append("prompt", context);
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await api<{ transcript: string; model: string }>("/api/meetings/transcribe", { method: "POST", body: form });
        patch(index, { status: "done", text: res.transcript, model: res.model });
        return;
      } catch (e) {
        // Gateway hiccups and timeouts are usually transient: try each part once more before giving up.
        const transient = !(e instanceof ApiError) || e.status >= 500;
        if (attempt < 2 && transient) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        patch(index, { status: "failed", error: e instanceof ApiError ? e.message : "Transcription failed" });
        return;
      }
    }
  };

  const enqueue = (index: number) => {
    chain.current = chain.current.then(() => run(index));
    return chain.current;
  };

  return {
    parts,
    add(blob: Blob, seconds: number, name: string) {
      const index = ref.current.length;
      commit([...ref.current, { index, blob, name, seconds, status: "queued", text: "" }]);
      return enqueue(index);
    },
    retry: enqueue,
    /** Resolves when every queued part has been processed. */
    settle: () => chain.current,
    /** The transcript so far, in order (reads the latest state, safe to call right after settle()). */
    text: () =>
      ref.current
        .filter((x) => x.text)
        .map((x) => x.text)
        .join("\n\n"),
    model: () => ref.current.find((x) => x.model)?.model ?? null,
    count: () => ref.current.length,
    failed: () => ref.current.filter((x) => x.status === "failed").length,
    reset() {
      commit([]);
      chain.current = Promise.resolve();
    },
  };
}

export function PartsStatus({ parts, onRetry }: { parts: Part[]; onRetry?: (index: number) => void }) {
  if (!parts.length) return null;
  const done = parts.filter((p) => p.status === "done").length;
  const failed = parts.filter((p) => p.status === "failed");
  const working = parts.find((p) => p.status === "transcribing");
  return (
    <div className="space-y-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-1" aria-label={`${done} of ${parts.length} parts transcribed`}>
        {parts.map((p) => (
          <span
            key={p.index}
            title={`Part ${p.index + 1}: ${p.status}`}
            className={cn(
              "h-1.5 w-6 rounded-full",
              p.status === "done" && "bg-accent",
              p.status === "transcribing" && "animate-pulse bg-accent-line/60",
              p.status === "queued" && "bg-surface-3",
              p.status === "failed" && "bg-bad",
            )}
          />
        ))}
        <span className="ml-1.5 tabular-nums text-ink-3">
          {done}/{parts.length} parts transcribed{working ? ` · part ${working.index + 1} in progress` : ""}
        </span>
      </div>
      {failed.map((p) => (
        <div key={p.index} className="flex items-center gap-2 text-bad">
          <AlertTriangle className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1">
            Part {p.index + 1} couldn’t be transcribed: {p.error}
          </span>
          {onRetry && (
            <Button type="button" size="sm" variant="secondary" onClick={() => onRetry(p.index)}>
              <RotateCcw /> Retry
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Record a call
// ---------------------------------------------------------------------------------------------

type Phase = "setup" | "starting" | "recording" | "finishing" | "finished";

export type CallResult = { transcript: string; seconds: number; model: string | null; parts: number; failed: number };

/**
 * Records a call from the microphone (plus, in Chromium browsers, a Zoom/Meet/Teams tab) and
 * transcribes it every SEGMENT_SECONDS, so the transcript builds while the call is running.
 */
export function CallRecorderPanel({ onActiveChange, onFinished }: { onActiveChange: (active: boolean) => void; onFinished: (result: CallResult) => void }) {
  const supported = React.useSyncExternalStore(
    () => () => {},
    () => canRecord(),
    () => true,
  );
  const tabSupported = React.useSyncExternalStore(
    () => () => {},
    () => canCaptureTabAudio(),
    () => false,
  );
  const [phase, setPhase] = React.useState<Phase>("setup");
  const [useTab, setUseTab] = React.useState(true);
  const [consent, setConsent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [elapsed, setElapsed] = React.useState(0);
  const [tabLive, setTabLive] = React.useState(false);
  const [result, setResult] = React.useState<CallResult | null>(null);
  const recorder = React.useRef<CallRecorder | null>(null);
  const startedAt = React.useRef(0);
  const meter = React.useRef<HTMLSpanElement>(null);
  const live = React.useRef<HTMLDivElement>(null);
  const q = usePartTranscriber();

  // Clock and level meter while recording.
  React.useEffect(() => {
    if (phase !== "recording") return;
    const clock = setInterval(() => setElapsed((performance.now() - startedAt.current) / 1000), 500);
    let raf = 0;
    const draw = () => {
      if (meter.current && recorder.current) meter.current.style.transform = `scaleX(${Math.max(0.04, recorder.current.level())})`;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      clearInterval(clock);
      cancelAnimationFrame(raf);
    };
  }, [phase]);

  // Warn before leaving the page mid-call, and release the microphone if the panel unmounts.
  React.useEffect(() => {
    if (phase !== "recording" && phase !== "finishing") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase]);
  React.useEffect(() => () => recorder.current?.release(), []);

  // Keep the live transcript scrolled to the newest text.
  const liveText = q.parts.filter((p) => p.text).map((p) => p.text).join("\n\n");
  React.useEffect(() => {
    if (live.current) live.current.scrollTop = live.current.scrollHeight;
  }, [liveText]);

  const finish = async (seconds: number) => {
    await q.settle();
    const r: CallResult = { transcript: q.text(), seconds, model: q.model(), parts: q.count(), failed: q.failed() };
    setResult(r);
    setPhase("finished");
    onActiveChange(false);
    onFinished(r);
  };

  const start = async () => {
    setError(null);
    setNotice(null);
    setPhase("starting");
    q.reset();
    const rec = new CallRecorder({
      onSegment: (blob, seconds) => {
        void q.add(blob, seconds, `call-part-${String(q.count() + 1).padStart(2, "0")}.${rec.extension}`);
      },
      onTabEnded: () => {
        setTabLive(false);
        setNotice("Tab sharing stopped. Still recording from your microphone.");
      },
      onMicLost: () => setNotice("Your microphone disconnected. End the call to keep what was recorded."),
    });
    try {
      await rec.start({ tabAudio: tabSupported && useTab });
    } catch (e) {
      rec.release();
      setPhase("setup");
      setError(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Microphone access was blocked. Allow the microphone for this site in your browser’s address bar, then try again."
          : "Couldn’t start recording. Check that a microphone is connected and not in use by another app.",
      );
      return;
    }
    recorder.current = rec;
    setTabLive(rec.hasTabAudio);
    if (tabSupported && useTab && !rec.hasTabAudio) setNotice("No tab audio was shared, so only your microphone is recorded. To include the call, pick the meeting tab and turn on “Share tab audio”.");
    startedAt.current = performance.now();
    setElapsed(0);
    setPhase("recording");
    onActiveChange(true);
  };

  const stop = async () => {
    const seconds = (performance.now() - startedAt.current) / 1000;
    setElapsed(seconds);
    setPhase("finishing");
    await recorder.current?.stop();
    recorder.current = null;
    await finish(seconds);
  };

  const retry = async (index: number) => {
    await q.retry(index);
    if (phase === "finished" && result) {
      const r = { ...result, transcript: q.text(), failed: q.failed(), model: q.model() };
      setResult(r);
      onFinished(r);
    }
  };

  if (!supported) {
    return (
      <div className="mb-3 rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-[13px] text-ink-3">
        This browser can’t record audio. Use a recent version of Chrome, Edge, Safari or Firefox, or upload a recording instead.
      </div>
    );
  }

  if (phase === "setup" || phase === "starting") {
    return (
      <div className="mb-3 rounded-2xl border border-line bg-surface-2/50 p-5">
        <div className="flex items-start gap-3">
          <span className="clay flex size-11 shrink-0 items-center justify-center rounded-2xl text-white">
            <Mic className="size-5" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-[17px] font-bold tracking-tight">Record a call</h3>
            <p className="mt-0.5 text-[13px] leading-relaxed text-ink-3">
              MINUTA records your microphone{tabSupported ? " and, if you like, the audio of a Zoom, Google Meet or Teams tab" : ""}, and transcribes it {SEGMENT_SECONDS === 60 ? "every minute" : `every ${SEGMENT_SECONDS / 60} minutes`}
              while you talk. When you end the call, review the transcript and save it like any other meeting.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {tabSupported ? (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface p-3 text-[13px]">
              <input type="checkbox" className="mt-0.5 accent-[var(--accent)]" checked={useTab} onChange={(e) => setUseTab(e.target.checked)} />
              <span>
                <span className="flex items-center gap-1.5 font-medium text-ink">
                  <MonitorUp className="size-3.5" /> Include audio from a browser tab
                </span>
                <span className="mt-0.5 block text-xs text-ink-3">For calls in a browser tab. After you press Start, choose the meeting tab and turn on “Share tab audio”.</span>
              </span>
            </label>
          ) : (
            <p className="rounded-xl border border-line bg-surface p-3 text-xs text-ink-3">
              This browser records your microphone only. To capture everyone on a browser call, use Chrome or Edge, or join the call on speaker.
            </p>
          )}
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface p-3 text-[13px]">
            <input type="checkbox" className="mt-0.5 accent-[var(--accent)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>
              <span className="font-medium text-ink">Everyone on the call knows it’s being recorded and transcribed.</span>
              <span className="mt-0.5 block text-xs text-ink-3">Many places require consent from all participants before recording.</span>
            </span>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="button" variant="primary" size="lg" onClick={start} disabled={!consent} loading={phase === "starting"}>
            <span className="size-2.5 rounded-full bg-white" /> Start recording
          </Button>
          <span className="flex items-center gap-1.5 text-xs text-ink-4">
            <Headphones className="size-3.5" /> Use headphones so the call isn’t recorded twice.
          </span>
        </div>
        {error && <p className="mt-3 text-[13px] text-bad">{error}</p>}
        <p className="mt-3 text-[11px] text-ink-4">Audio is sent in parts to the transcription model through Netlify AI Gateway and is never stored. Only the transcript is saved, after you review it.</p>
      </div>
    );
  }

  return (
    <div className="mb-3 rounded-2xl border border-line bg-surface-2/50 p-5">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2.5">
          {phase === "recording" ? (
            <span className="relative flex size-3">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-bad opacity-60" />
              <span className="relative inline-flex size-3 rounded-full bg-bad" />
            </span>
          ) : phase === "finishing" ? (
            <Loader2 className="size-4 animate-spin text-accent-text" />
          ) : (
            <Check className="size-4 text-good" />
          )}
          <span className="font-display text-[28px] font-extrabold tabular-nums tracking-tight">{formatClock(elapsed)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold text-ink">
            {phase === "recording" ? "Recording" : phase === "finishing" ? "Transcribing the last part…" : "Call recorded"}
          </div>
          {phase === "recording" && (
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
              <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 ring-1 ring-line">
                <Mic className="size-3" /> Microphone
              </span>
              {tabLive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 ring-1 ring-line">
                  <MonitorUp className="size-3" /> Tab audio
                </span>
              )}
              <span className="relative h-1.5 w-24 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                <span ref={meter} className="absolute inset-0 origin-left rounded-full bg-accent transition-transform duration-75" style={{ transform: "scaleX(0.04)" }} />
              </span>
            </div>
          )}
        </div>
        {phase === "recording" && (
          <Button type="button" variant="danger" size="lg" onClick={stop}>
            <Square className="fill-current" /> End call
          </Button>
        )}
        {phase === "finished" && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              q.reset();
              setResult(null);
              setPhase("setup");
            }}
          >
            <RotateCcw /> Record again
          </Button>
        )}
      </div>

      {notice && phase === "recording" && <p className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn">{notice}</p>}

      <div className="mt-4">
        <PartsStatus parts={q.parts} onRetry={retry} />
      </div>

      {phase !== "finished" && (
        <div ref={live} className="scrollbar-thin mt-3 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-surface p-3 font-mono text-[12.5px] leading-relaxed text-ink-2">
          {liveText || (
            <span className="text-ink-4">
              The transcript appears here {SEGMENT_SECONDS === 60 ? "every minute" : `every ${SEGMENT_SECONDS / 60} minutes`} as each part is transcribed{phase === "finishing" ? "…" : ". Keep talking."}
            </span>
          )}
        </div>
      )}

      {phase === "finished" && result && (
        <p className="mt-3 text-[13px] text-ink-2">
          {result.transcript
            ? `Recorded ${formatClock(result.seconds)} and transcribed it in ${result.parts} ${result.parts === 1 ? "part" : "parts"}${result.model ? ` with ${result.model}` : ""}. Review the transcript below. Speaker names aren’t detected from audio, so add “Name:” labels where you can; otherwise MINUTA matches owners from the participant list and context.`
            : "No speech was transcribed from this recording. Check your microphone and try again."}
        </p>
      )}
    </div>
  );
}
