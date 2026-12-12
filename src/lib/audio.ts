"use client";
/**
 * Browser-side audio helpers for MINUTA.
 *
 * Audio is transcribed through Netlify AI Gateway, which caps the size of one request (about 500 KB of
 * audio), and functions run for at most 60 s. So audio is never sent in one piece: calls are recorded
 * in short, compressed, self-contained parts, and uploaded files are decoded here in the browser and
 * re-encoded into small parts. Each part is transcribed on its own.
 */

/**
 * Length of one part. Short enough that a part is transcribed well inside the function time limit
 * (and the live transcript updates often), long enough to keep context.
 */
export const SEGMENT_SECONDS = 60;
/** Opus bitrate for recorded and re-encoded parts: clear speech, about 180 KB per 1-minute part. */
export const SPEECH_BITRATE = 24_000;
/** Files up to this size are sent as they are, without decoding. */
export const MAX_UPLOAD_BYTES = 480 * 1024;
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
    const rec = new MediaRecorder(this.mixed, { ...(this.type.mimeType ? { mimeType: this.type.mimeType } : {}), audioBitsPerSecond: SPEECH_BITRATE });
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

const RATE = 16_000;
/** WAV fallback parts (when the browser can't encode Opus): 15 s of 16 kHz mono is 480 KB. */
const WAV_PART_SECONDS = 15;

/**
 * Decodes an audio file in the browser and splits it into small parts that fit one transcription request:
 * SEGMENT_SECONDS-long Ogg Opus parts where the browser can encode Opus (WebCodecs), otherwise 15-second WAV parts.
 */
export async function splitAudioFile(file: File): Promise<{ blob: Blob; seconds: number }[]> {
  // An OfflineAudioContext at 16 kHz decodes and resamples in one step, keeping memory use low.
  const ctx = new OfflineAudioContext(1, RATE, RATE);
  const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const mono = (start: number, end: number) => {
    const out = new Float32Array(end - start);
    for (let i = start; i < end; i++) {
      let v = 0;
      for (const ch of channels) v += ch[i];
      out[i - start] = Math.max(-1, Math.min(1, v / channels.length));
    }
    return out;
  };
  const opus = await canEncodeOpus();
  const perPart = (opus ? SEGMENT_SECONDS : WAV_PART_SECONDS) * RATE;
  const tail = (opus ? 5 : 2) * RATE;
  const parts: { blob: Blob; seconds: number }[] = [];
  for (let start = 0; start < buffer.length; start += perPart) {
    let end = Math.min(buffer.length, start + perPart);
    if (buffer.length - end < tail) end = buffer.length; // fold a short tail into this part
    if (end - start < RATE) break; // ignore a trailing sliver under one second
    const samples = mono(start, end);
    parts.push({ blob: opus ? await encodeOggOpus(samples) : wav(samples), seconds: (end - start) / RATE });
    if (end === buffer.length) break;
  }
  return parts;
}

const OPUS_CONFIG = { codec: "opus", sampleRate: RATE, numberOfChannels: 1, bitrate: SPEECH_BITRATE } as const;

async function canEncodeOpus() {
  try {
    return typeof AudioEncoder !== "undefined" && Boolean((await AudioEncoder.isConfigSupported(OPUS_CONFIG)).supported);
  } catch {
    return false;
  }
}

/** Encodes mono 16 kHz samples as an Ogg Opus file with WebCodecs. */
async function encodeOggOpus(samples: Float32Array): Promise<Blob> {
  const packets: { data: Uint8Array; samples48k: number }[] = [];
  let failure: unknown = null;
  const encoder = new AudioEncoder({
    output: (chunk) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      // Ogg granule positions count 48 kHz samples whatever the input rate.
      packets.push({ data, samples48k: Math.round(((chunk.duration ?? 20_000) * 48_000) / 1_000_000) });
    },
    error: (e) => (failure = e),
  });
  encoder.configure(OPUS_CONFIG);
  for (let offset = 0; offset < samples.length; offset += RATE) {
    const frame = samples.subarray(offset, Math.min(samples.length, offset + RATE));
    const data = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfChannels: 1, numberOfFrames: frame.length, timestamp: Math.round((offset / RATE) * 1_000_000), data: frame.slice() });
    encoder.encode(data);
    data.close();
  }
  await encoder.flush();
  encoder.close();
  if (failure) throw failure;
  return oggOpus(packets);
}

const PRE_SKIP = 312;

function oggOpus(packets: { data: Uint8Array; samples48k: number }[]): Blob {
  const serial = (Math.random() * 0xffffffff) >>> 0;
  const pages: Uint8Array[] = [];
  let sequence = 0;
  const page = (segments: Uint8Array[], granule: number, flags: number) => {
    const lacing: number[] = [];
    for (const s of segments) {
      for (let n = s.length; n >= 255; n -= 255) lacing.push(255);
      lacing.push(s.length % 255);
    }
    const bodyLength = segments.reduce((n, s) => n + s.length, 0);
    const out = new Uint8Array(27 + lacing.length + bodyLength);
    const view = new DataView(out.buffer);
    out.set([0x4f, 0x67, 0x67, 0x53], 0); // "OggS"
    out[5] = flags;
    view.setUint32(6, granule >>> 0, true);
    view.setUint32(10, Math.floor(granule / 2 ** 32), true);
    view.setUint32(14, serial, true);
    view.setUint32(18, sequence++, true);
    out[26] = lacing.length;
    out.set(lacing, 27);
    let at = 27 + lacing.length;
    for (const s of segments) {
      out.set(s, at);
      at += s.length;
    }
    view.setUint32(22, crc32(out), true);
    pages.push(out);
  };
  const head = new Uint8Array(19);
  const hv = new DataView(head.buffer);
  head.set([...new TextEncoder().encode("OpusHead"), 1, 1]); // version 1, mono
  hv.setUint16(10, PRE_SKIP, true);
  hv.setUint32(12, RATE, true);
  page([head], 0, 0x02);
  const vendor = new TextEncoder().encode("MINUTA");
  const tags = new Uint8Array(8 + 4 + vendor.length + 4);
  tags.set(new TextEncoder().encode("OpusTags"));
  new DataView(tags.buffer).setUint32(8, vendor.length, true);
  tags.set(vendor, 12);
  page([tags], 0, 0);
  let granule = PRE_SKIP;
  let batch: Uint8Array[] = [];
  let laces = 0;
  packets.forEach((p, i) => {
    const need = Math.floor(p.data.length / 255) + 1;
    if (laces + need > 255) {
      page(batch, granule, 0);
      batch = [];
      laces = 0;
    }
    batch.push(p.data);
    laces += need;
    granule += p.samples48k;
    if (i === packets.length - 1) page(batch, granule, 0x04);
  });
  return new Blob(pages as BlobPart[], { type: "audio/ogg" });
}

let CRC_TABLE: Uint32Array | null = null;
function crc32(bytes: Uint8Array) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let r = i << 24;
      for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
      CRC_TABLE[i] = r >>> 0;
    }
  }
  let crc = 0;
  for (const b of bytes) crc = ((crc << 8) ^ CRC_TABLE[((crc >>> 24) ^ b) & 0xff]) >>> 0;
  return crc;
}

function wav(samples: Float32Array, rate = RATE): Blob {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) pcm[i] = samples[i] < 0 ? samples[i] * 0x8000 : samples[i] * 0x7fff;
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
