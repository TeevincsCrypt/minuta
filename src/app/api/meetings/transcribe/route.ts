import { HttpError, json } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { transcribeAudio } from "@/lib/server/ai/transcribe";

export const maxDuration = 60;
const MAX_BYTES = 4.5 * 1024 * 1024; // Netlify Functions accept request bodies up to ~6 MB.
const TYPES = /^(audio|video)\/(mpeg|mp3|mp4|m4a|x-m4a|wav|x-wav|wave|webm|ogg|flac|aac)$/;

/** Transcribe an uploaded recording. The text is returned for review; it is only saved once the user creates the meeting. */
export const POST = withCtx(async (_ctx, req) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get("audio");
  if (!(file instanceof File)) throw new HttpError(400, "Attach an audio file in the 'audio' field");
  if (file.size > MAX_BYTES) throw new HttpError(413, "Audio files must be 4.5 MB or smaller. Trim the recording or paste a transcript.");
  if (file.type && !TYPES.test(file.type)) throw new HttpError(415, `Unsupported audio format (${file.type}). Use MP3, M4A, WAV, WEBM, OGG or FLAC.`);
  const { text, model } = await transcribeAudio(file);
  return json({ transcript: text, model, filename: file.name });
});
