"use client";
/**
 * Browser-side audio helpers for MINUTA.
 *
 * Netlify Functions accept request bodies of about 6 MB and run for at most 60 s, so audio is never
 * sent in one piece: calls are recorded in short, self-contained parts, and long uploaded files are
 * split into parts here in the browser. Each part is transcribed on its own.
 */

/** Length of one recorded part. Short enough to transcribe quickly, long enough to keep context. */
export const SEGMENT_SECONDS = 120;
/** Largest file sent to the server in one request. */
export const MAX_UPLOAD_BYTES = 4.5 * 1024 * 1024;
/** Largest file we try to decode and split in the browser. */
export const MAX_SPLIT_BYTES = 50 * 1024 * 1024;

export function pickRecordingType(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: "audio/webm;codecs=opus", ext: "webm" },
    { mimeType: "audio/webm", ext: "webm" },
    { mimeType: "audio/mp4", ext: "m4a" },
    { mimeType: "audio/ogg;codecs=opus", ext: "ogg" },
  ];
  if (typeof MediaRecorder === "undefined") return { mimeType: "", ext: "webm" };
  return candidates.find((c) => MediaRecorder.isTypeSupported(c.mimeType)) ?? { mimeType: "", ext: "webm" };
}

export function canRecord() {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

/** Tab-audio capture works in Chromium browsers (Chrome, Edge, Arc, Brave); Safari and Firefox don't share tab audio. */
export function canCaptureTabAudio() {
  if (typeof window === "undefined" || !navigator.mediaDevices?.getDisplayMedia) return false;
  const ua = navigator.userAgent;
  return /Chrome|Chromium|Edg\//.test(ua) && !/Mobile|Android/.test(ua);
}

export type RecorderEvents = {
  /** A finished, self-contained part of the recording. */
  onSegment: (blob: Blob, seconds: number) => void;
  /** The shared tab stopped (the user ended screen sharing); recording continues from the microphone. */
  onTabEnded?: () => void;
  /** The microphone was disconnected or permission revoked. */
  onMicLost?: () => void;
};

/**
 * Records the microphone, optionally mixed with a browser tab's audio (a Zoom/Meet/Teams tab),
 * and emits a standalone audio file every SEGMENT_SECONDS. Each part is produced by its own
 * MediaRecorder, so every part has its own header and can be transcribed independently.
 */
export class CallRecorder {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private streams: MediaStream[] = [];
  private mixed: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private segmentStart = 0;
  private stopped = false;
  private pending: Promise<void>[] = [];
  private type = pickRecordingType();
  hasTabAudio = false;

  constructor(private events: RecorderEvents) {}

  async start({ tabAudio }: { tabAudio: boolean }) {
    const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.streams.push(mic);
    let display: MediaStream | null = null;
    if (tabAudio) {
      try {
        // Chrome only shares audio together with video; the video track is kept but never used.
        display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        this.streams.push(display);
      } catch {
        display = null; // The user cancelled the picker: continue with the microphone only.
      }
    }

    this.ctx = new AudioContext();
    const dest = this.ctx.createMediaStreamDestination();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    const micSource = this.ctx.createMediaStreamSource(mic);
    micSource.connect(dest);
    micSource.connect(this.analyser);

    const tabTrack = display?.getAudioTracks()[0];
    if (display && tabTrack) {
      const tabStream = new MediaStream([tabTrack]);
      const tabSource = this.ctx.createMediaStreamSource(tabStream);
      tabSource.connect(dest);
      tabSource.connect(this.analyser);
      this.hasTabAudio = true;
      tabTrack.addEventListener("ended", () => {
        this.hasTabAudio = false;
        this.events.onTabEnded?.();
      });
    } else if (display) {
      // Shared a window or screen without audio: nothing to record from it.
      display.getTracks().forEach((t) => t.stop());
    }
    mic.getAudioTracks()[0]?.addEventListener("ended", () => this.events.onMicLost?.());

    this.mixed = dest.stream;
    this.startSegment();
  }

  /** Current input level, 0–1, for a meter. */
  level(): number {
    if (!this.analyser) return 0;
    const data = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(data);
    let peak = 0;
    for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
    return Math.min(1, peak / 64);
  }

  private startSegment() {
    if (!this.mixed || this.stopped) return;
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(this.mixed, { ...(this.type.mimeType ? { mimeType: this.type.mimeType } : {}), audioBitsPerSecond: 32_000 });
    this.recorder = rec;
    this.segmentStart = performance.now();
    const started = this.segmentStart;
    let done: () => void = () => {};
    this.pending.push(new Promise<void>((resolve) => (done = resolve)));
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const seconds = (performance.now() - started) / 1000;
      const baseType = (rec.mimeType || this.type.mimeType || "audio/webm").split(";")[0];
      if (seconds >= 1 && chunks.length) this.events.onSegment(new Blob(chunks, { type: baseType }), seconds);
      done();
    };
    rec.start();
    this.timer = setTimeout(() => this.rotate(), SEGMENT_SECONDS * 1000);
  }

  private rotate() {
    const current = this.recorder;
    if (!current || this.stopped) return;
    this.startSegment(); // start the next part first so no audio is lost between parts
    if (current.state !== "inactive") current.stop();
  }

  get extension() {
    return this.type.ext;
  }

  /** Stops recording, flushes the final part and releases the microphone and tab. */
  async stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.recorder && this.recorder.state !== "inactive") this.recorder.stop();
    await Promise.all(this.pending);
    this.release();
  }

  release() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    this.streams = [];
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.analyser = null;
  }
}

/**
 * Decodes an audio file in the browser and splits it into WAV parts of SEGMENT_SECONDS
 * (16 kHz mono, about 3.8 MB each), so long recordings fit within the request limit.
 */
export async function splitAudioFile(file: File): Promise<{ blob: Blob; seconds: number }[]> {
  const RATE = 16_000;
  // An OfflineAudioContext at 16 kHz decodes and resamples in one step, keeping memory use low.
  const ctx = new OfflineAudioContext(1, RATE, RATE);
  const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const perPart = SEGMENT_SECONDS * buffer.sampleRate;
  const parts: { blob: Blob; seconds: number }[] = [];
  for (let start = 0; start < buffer.length; start += perPart) {
    let end = Math.min(buffer.length, start + perPart);
    if (buffer.length - end < 5 * buffer.sampleRate) end = buffer.length; // fold a short tail into this part
    if (end - start < buffer.sampleRate) break; // ignore a trailing sliver under one second
    const pcm = new Int16Array(end - start);
    for (let i = start; i < end; i++) {
      let v = 0;
      for (const ch of channels) v += ch[i];
      v = Math.max(-1, Math.min(1, v / channels.length));
      pcm[i - start] = v < 0 ? v * 0x8000 : v * 0x7fff;
    }
    parts.push({ blob: wav(pcm, buffer.sampleRate), seconds: (end - start) / buffer.sampleRate });
    if (end === buffer.length) break;
  }
  return parts;
}

/**
 * Converts one recorded part (WebM/Opus, MP4/AAC…) to 16 kHz mono WAV, the format every transcription
 * model on the gateway accepts. A 2-minute part is about 3.8 MB. Falls back to the original on failure.
 */
export async function toWav(blob: Blob): Promise<Blob> {
  if (/wav/.test(blob.type)) return blob;
  try {
    const parts = await splitAudioFile(new File([blob], "part", { type: blob.type }));
    return parts.length === 1 ? parts[0].blob : blob;
  } catch {
    return blob;
  }
}

function wav(pcm: Int16Array, rate: number): Blob {
  const header = new DataView(new ArrayBuffer(44));
  const write = (offset: number, s: string) => [...s].forEach((c, i) => header.setUint8(offset + i, c.charCodeAt(0)));
  write(0, "RIFF");
  header.setUint32(4, 36 + pcm.byteLength, true);
  write(8, "WAVE");
  write(12, "fmt ");
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true); // PCM
  header.setUint16(22, 1, true); // mono
  header.setUint32(24, rate, true);
  header.setUint32(28, rate * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  write(36, "data");
  header.setUint32(40, pcm.byteLength, true);
  return new Blob([header.buffer, pcm.buffer as ArrayBuffer], { type: "audio/wav" });
}

export const formatClock = (s: number) => {
  const t = Math.max(0, Math.floor(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};
