"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, ClipboardPaste, FileAudio, FileUp, Loader2, Mic, Sparkles, Wand2 } from "lucide-react";
import { Button, Card, ErrorNote, Input, Label, PageHeader, Segmented, Select, Textarea, useToast } from "@/components/ui";
import { useWorkspace } from "@/components/app-shell";
import { api, ApiError, refreshAll, useApi } from "@/lib/client";
import { cn } from "@/lib/utils";
import { SAMPLE_MEETING, sampleTranscript } from "@/lib/sample-transcript";
import type { Person } from "@/lib/types";
import { CallRecorderPanel, PartsStatus, usePartTranscriber, type CallResult } from "@/components/call-recorder";
import { formatClock, MAX_SPLIT_BYTES, MAX_UPLOAD_BYTES, splitAudioFile } from "@/lib/audio";

type Mode = "paste" | "call" | "file" | "audio";
type Stage = "idle" | "saving" | "analyzing" | "done";

const TYPES = [
  ["general", "General"],
  ["project_sync", "Project sync"],
  ["planning", "Planning"],
  ["client_call", "Client call"],
  ["standup", "Standup"],
  ["one_on_one", "1:1"],
  ["review", "Review / retro"],
  ["interview", "Interview"],
];

/** Strip cue numbers and timestamps from WebVTT / SRT captions, keeping "Speaker: text" lines. */
function captionsToText(raw: string) {
  const out: string[] = [];
  for (const line of raw.replace(/\r/g, "").split("\n")) {
    const l = line.trim();
    if (!l || l === "WEBVTT" || /^\d+$/.test(l) || /-->/.test(l) || /^(NOTE|STYLE|REGION)\b/.test(l)) continue;
    const voice = l.match(/^<v\s+([^>]+)>(.*?)(<\/v>)?$/);
    const text = voice ? `${voice[1].trim()}: ${voice[2]}` : l.replace(/<[^>]+>/g, "");
    if (out.length && out[out.length - 1] === text) continue;
    out.push(text);
  }
  return out.join("\n");
}

function localNow() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export default function NewMeetingPage() {
  return (
    <React.Suspense>
      <NewMeeting />
    </React.Suspense>
  );
}

function NewMeeting() {
  const router = useRouter();
  const params = useSearchParams();
  const me = useWorkspace();
  const toast = useToast();
  const { data: directory } = useApi<{ people: Person[] }>("/api/people");

  const sample = params.get("sample") === "1";
  const [mode, setMode] = React.useState<Mode>("paste");
  const [title, setTitle] = React.useState(sample ? SAMPLE_MEETING.title : "");
  const [when, setWhen] = React.useState(localNow);
  const [type, setType] = React.useState(sample ? SAMPLE_MEETING.meeting_type : "general");
  const [duration, setDuration] = React.useState(sample ? String(SAMPLE_MEETING.duration_minutes) : "");
  const [participants, setParticipants] = React.useState<string[]>(sample ? SAMPLE_MEETING.participants : []);
  const [personInput, setPersonInput] = React.useState("");
  const [transcript, setTranscript] = React.useState(() => (sample ? sampleTranscript() : ""));
  const [audio, setAudio] = React.useState<{ filename: string; model: string } | null>(null);
  const [transcribing, setTranscribing] = React.useState(false);
  const [recording, setRecording] = React.useState(false);
  const split = usePartTranscriber();
  const [stage, setStage] = React.useState<Stage>("idle");
  const [error, setError] = React.useState<unknown>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const audioRef = React.useRef<HTMLInputElement>(null);

  const loadSample = () => {
    setTitle(SAMPLE_MEETING.title);
    setType(SAMPLE_MEETING.meeting_type);
    setDuration(String(SAMPLE_MEETING.duration_minutes));
    setParticipants(SAMPLE_MEETING.participants);
    setTranscript(sampleTranscript());
    setMode("paste");
    setWhen(localNow());
  };


  const addPerson = (raw: string) => {
    const names = raw.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
    if (!names.length) return;
    setParticipants((prev) => [...prev, ...names.filter((n) => !prev.some((p) => p.toLowerCase() === n.toLowerCase()))]);
    setPersonInput("");
  };

  const readFile = async (file: File) => {
    setError(null);
    if (file.size > 2_000_000) return setError(new Error("Transcript files must be under 2 MB."));
    const text = await file.text();
    const isCaptions = /\.(vtt|srt)$/i.test(file.name) || text.startsWith("WEBVTT");
    setTranscript(isCaptions ? captionsToText(text) : text);
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
    toast(`Loaded ${file.name}`);
  };

  const transcribe = async (file: File) => {
    setError(null);
    setTranscribing(true);
    split.reset();
    try {
      if (file.size > MAX_SPLIT_BYTES) throw new Error("Recordings must be 50 MB or smaller. For longer meetings, use Record call, or split the file.");
      // Larger recordings are decoded in the browser and re-encoded into small parts, so each request
      // stays under the AI Gateway's size limit and long meetings work too.
      let parts: { blob: Blob; seconds: number }[] | null = null;
      if (file.size > MAX_UPLOAD_BYTES) {
        try {
          parts = await splitAudioFile(file);
        } catch {
          throw new Error("This browser couldn’t read that audio file. Try MP3, M4A or WAV, or paste the transcript.");
        }
      }
      if (!parts) {
        // Small enough to send as it is.
        const form = new FormData();
        form.append("audio", file);
        const res = await api<{ transcript: string; model: string; filename: string }>("/api/meetings/transcribe", { method: "POST", body: form });
        setTranscript(res.transcript);
        setAudio({ filename: res.filename, model: res.model });
      } else {
        if (!parts.length) throw new Error("This recording is too short to transcribe.");
        parts.forEach((p, i) => void split.add(p.blob, p.seconds, `${file.name.replace(/\.[^.]+$/, "")}-part-${i + 1}.${p.blob.type === "audio/ogg" ? "ogg" : "wav"}`));
        await split.settle();
        const text = split.text();
        if (!text) throw new Error(split.failed() ? "The recording couldn’t be transcribed. Retry the parts above, or paste the transcript." : "No speech could be heard in this recording.");
        setTranscript(text);
        setAudio({ filename: file.name, model: split.model() ?? "speech-to-text" });
        const minutes = Math.round(parts.reduce((n, p) => n + p.seconds, 0) / 60);
        if (!duration && minutes) setDuration(String(minutes));
        if (split.failed()) setError(new Error(`${split.failed()} part(s) couldn’t be transcribed. Retry them above, or fill in the gaps by hand.`));
      }
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
    } catch (e) {
      setError(e);
    } finally {
      setTranscribing(false);
    }
  };

  const retryPart = async (index: number) => {
    await split.retry(index);
    setTranscript(split.text());
    if (!split.failed()) setError(null);
  };

  const onCallFinished = (r: CallResult) => {
    setTranscript(r.transcript);
    setAudio(r.transcript ? { filename: `Call recording (${formatClock(r.seconds)})`, model: r.model ?? "speech-to-text" } : null);
    const minutes = Math.max(1, Math.round(r.seconds / 60));
    if (!duration) setDuration(String(minutes));
    if (!title) setTitle(`Call on ${new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}`);
    setError(r.failed ? new Error(`${r.failed} part(s) of the call couldn’t be transcribed. Retry them above before saving.`) : null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) return setError(new Error("Give the meeting a title."));
    if (transcript.trim().length < 40) return setError(new Error("The transcript is too short to analyse (40 characters minimum)."));
    setStage("saving");
    let id: string;
    try {
      const res = await api<{ meeting: { id: string } }>("/api/meetings", {
        method: "POST",
        json: {
          title: title.trim(),
          occurred_at: new Date(when).toISOString(),
          meeting_type: type,
          duration_minutes: duration ? Number(duration) : null,
          participants,
          transcript,
          source: audio ? "audio" : "transcript",
          audio_filename: audio?.filename ?? null,
        },
      });
      id = res.meeting.id;
    } catch (err) {
      setStage("idle");
      return setError(err);
    }
    if (!me?.capabilities.ai) {
      await refreshAll();
      router.push(`/app/meetings/${id}`);
      return;
    }
    setStage("analyzing");
    try {
      await api(`/api/meetings/${id}/analyze`, { method: "POST" });
      setStage("done");
      await refreshAll();
      router.push(`/app/meetings/${id}?review=1`);
    } catch (err) {
      await refreshAll();
      const msg = err instanceof ApiError ? err.message : "Analysis failed";
      toast(`Transcript saved. ${msg}`, "error");
      router.push(`/app/meetings/${id}`);
    }
  };

  const busy = stage !== "idle";
  const words = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;

  return (
    <div className="mx-auto max-w-3xl animate-fade-in">
      <Link href="/app/meetings" className="mb-3 inline-flex items-center gap-1 text-xs text-ink-3 hover:text-ink">
        <ArrowLeft className="size-3" /> Meetings
      </Link>
      <PageHeader
        title={params.get("first") === "1" ? "Add your first meeting" : "New meeting"}
        description="Record a call, paste a transcript, or upload a transcript file or recording. MINUTA extracts decisions, commitments and tasks for you to review before anything is saved."
        actions={
          me?.workspace.is_demo ? (
            <Button variant="secondary" size="sm" onClick={loadSample} disabled={busy}>
              <Wand2 /> Load sample follow-up
            </Button>
          ) : null
        }
      />

      <form onSubmit={submit} className="space-y-4">
        <Card className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
            <div>
              <Label htmlFor="title">Title</Label>
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Weekly product sync" maxLength={200} required />
            </div>
            <div>
              <Label htmlFor="when">Date & time</Label>
              <Input id="when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
            <div>
              <Label htmlFor="type">Meeting type</Label>
              <Select id="type" value={type} onChange={(e) => setType(e.target.value)}>
                {TYPES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="duration" hint="optional">
                Duration (min)
              </Label>
              <Input id="duration" type="number" min={1} max={1440} value={duration} onChange={(e) => setDuration(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="people" hint="AI also detects speakers from the transcript">
              Participants
            </Label>
            <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1.5 focus-within:border-ink-3">
              {participants.map((p) => (
                <span key={p} className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-1.5 py-0.5 text-xs">
                  {p}
                  <button type="button" aria-label={`Remove ${p}`} className="text-ink-4 hover:text-bad" onClick={() => setParticipants(participants.filter((x) => x !== p))}>
                    ×
                  </button>
                </span>
              ))}
              <input
                id="people"
                list="people-directory"
                value={personInput}
                onChange={(e) => setPersonInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addPerson(personInput);
                  } else if (e.key === "Backspace" && !personInput && participants.length) setParticipants(participants.slice(0, -1));
                }}
                onBlur={() => addPerson(personInput)}
                placeholder={participants.length ? "" : "Type a name and press Enter"}
                className="min-w-[160px] flex-1 bg-transparent text-[13px] outline-none placeholder:text-ink-4"
              />
              <datalist id="people-directory">{directory?.people.map((p) => <option key={p.id} value={p.name} />)}</datalist>
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <Segmented<Mode>
              value={mode}
              onChange={(m) => !recording && !transcribing && setMode(m)}
              options={[
                { value: "paste", label: <span className="inline-flex items-center gap-1.5"><ClipboardPaste className="size-3.5" />Paste</span> },
                ...(me?.capabilities.transcription ? [{ value: "call" as Mode, label: <span className="inline-flex items-center gap-1.5"><Mic className="size-3.5" />Record call</span> }] : []),
                { value: "file", label: <span className="inline-flex items-center gap-1.5"><FileUp className="size-3.5" />Transcript file</span> },
                { value: "audio", label: <span className="inline-flex items-center gap-1.5"><FileAudio className="size-3.5" />Audio</span> },
              ]}
            />
            {words > 0 && <span className="text-xs tabular-nums text-ink-4">{words.toLocaleString()} words</span>}
          </div>

          {mode === "call" && <CallRecorderPanel onActiveChange={setRecording} onFinished={onCallFinished} />}

          {mode === "file" && (
            <div
              className="mb-3 flex flex-col items-center justify-center rounded-lg border border-dashed border-line-strong px-4 py-6 text-center"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files[0];
                if (f) readFile(f);
              }}
            >
              <FileUp className="mb-2 size-5 text-ink-3" />
              <p className="text-[13px]">Drop a .txt, .md, .vtt or .srt file, or</p>
              <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => fileRef.current?.click()}>
                Choose file
              </Button>
              <input ref={fileRef} type="file" accept=".txt,.md,.vtt,.srt,text/plain,text/vtt" hidden onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} />
              <p className="mt-2 text-[11px] text-ink-4">Caption timestamps are stripped automatically. The text is shown below for review.</p>
            </div>
          )}

          {mode === "audio" && (
            <div className="mb-3 rounded-lg border border-dashed border-line-strong px-4 py-6 text-center">
              {me?.capabilities.transcription ? (
                <>
                  <FileAudio className="mx-auto mb-2 size-5 text-ink-3" />
                  <p className="text-[13px]">Upload a recording (MP3, M4A, WAV, WEBM, OGG, FLAC · up to 50 MB)</p>
                  <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => audioRef.current?.click()} loading={transcribing}>
                    {transcribing ? "Transcribing via AI Gateway…" : "Choose recording"}
                  </Button>
                  {split.parts.length > 0 && (
                    <div className="mx-auto mt-3 max-w-md text-left">
                      <PartsStatus parts={split.parts} onRetry={retryPart} />
                    </div>
                  )}
                  <input ref={audioRef} type="file" accept="audio/*,video/webm,video/mp4" hidden onChange={(e) => e.target.files?.[0] && transcribe(e.target.files[0])} />
                  {audio ? (
                    <p className="mt-2 inline-flex items-center gap-1 text-xs text-good">
                      <Check className="size-3" /> Transcribed {audio.filename} with {audio.model}. Review and correct the text below before saving.
                    </p>
                  ) : (
                    <p className="mt-2 text-[11px] text-ink-4">Long recordings are split into parts in your browser. Audio goes to the transcription model through Netlify AI Gateway and is not stored; only the transcript is saved.</p>
                  )}
                </>
              ) : (
                <p className="text-[13px] text-ink-3">
                  Audio transcription isn’t available on this deployment because no speech-to-text model is configured in the AI Gateway. Paste a transcript or upload a transcript file instead.
                </p>
              )}
            </div>
          )}

          {!(mode === "call" && (recording || !transcript)) && (
            <Textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              rows={mode === "paste" ? 16 : 10}
              placeholder={"Sarah: Let's start with the launch date…\nMarcus: I'll have the staging environment ready by Friday.\n…"}
              className="font-mono text-[12.5px] leading-relaxed"
              aria-label="Transcript"
            />
          )}
          <p className="mt-2 text-[11px] text-ink-4">Speaker labels (“Name: …”) help MINUTA attribute commitments correctly.</p>
        </Card>

        {error ? <ErrorNote error={error} /> : null}

        <div className="flex flex-wrap items-center justify-end gap-3">
          {busy && <Progress stage={stage} ai={Boolean(me?.capabilities.ai)} />}
          <Button type="submit" variant="primary" size="lg" loading={busy} disabled={transcribing || recording}>
            <Sparkles /> {me?.capabilities.ai ? "Save & analyse" : "Save transcript"}
          </Button>
        </div>
        {!me?.capabilities.ai && me && (
          <p className="text-right text-xs text-ink-4">AI Gateway isn’t configured on this deployment. The transcript will be saved and can be analysed once it is.</p>
        )}
      </form>
    </div>
  );
}

function Progress({ stage, ai }: { stage: Stage; ai: boolean }) {
  const steps = [
    { key: "saving", label: "Saving to Netlify Database" },
    ...(ai ? [{ key: "analyzing", label: "Analysing via Netlify AI Gateway" }] : []),
  ];
  const idx = stage === "done" ? steps.length : steps.findIndex((s) => s.key === stage);
  return (
    <div className="flex items-center gap-3 text-xs text-ink-3">
      {steps.map((s, i) => (
        <span key={s.key} className={cn("inline-flex items-center gap-1.5", i === idx && "text-ink")}>
          {i < idx ? <Check className="size-3.5 text-good" /> : i === idx ? <Loader2 className="size-3.5 animate-spin" /> : <span className="size-3.5 rounded-full border border-line-strong" />}
          {s.label}
        </span>
      ))}
    </div>
  );
}
