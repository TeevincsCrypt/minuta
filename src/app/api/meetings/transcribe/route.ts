import { HttpError, json } from "@/lib/server/http";
import { withCtx } from "@/lib/server/route";
import { transcribeAudio } from "@/lib/server/ai/transcribe";

export const maxDuration = 60;
const MAX_BYTES = 4.5 * 1024 * 1024; // Netlify Functions accept request bodies up to ~6 MB.
const TYPES = /^(audio|video)\/(mpeg|mp3|mp4|m4a|x-m4a|wav|x-wav|wave|webm|ogg|flac|aac)$/;

/**
 * Transcribe an uploaded recording, or one part of a recorded call / long file. The text is returned for
 * review; nothing is stored until the user creates the meeting.
 */
export const POST = withCtx(async (_ctx, req) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get("audio");
  if (!(file instanceof File)) throw new HttpError(400, "Attach an audio file in the 'audio' field");
  if (file.size > MAX_BYTES) throw new HttpError(413, "Each audio part must be 4.5 MB or smaller.");
  const baseType = file.type.split(";")[0].trim();
  if (baseType && !TYPES.test(baseType)) throw new HttpError(415, `Unsupported audio format (${baseType}). Use MP3, M4A, WAV, WEBM, OGG or FLAC.`);
  // Parts of a recorded call (or of a long file split in the browser) carry the end of the previous part as context.
  const prompt = String(form?.get("prompt") ?? "").slice(-1000) || undefined;
  const isPart = form?.get("part") === "1";
  const { text, model } = await transcribeAudio(file, { prompt, allowEmpty: isPart });
  return json({ transcript: text, model, filename: file.name });
});
