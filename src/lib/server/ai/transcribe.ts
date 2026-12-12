import "server-only";
import OpenAI, { toFile } from "openai";
import { AIUnavailableError } from "./client";

/**
 * Audio transcription adapter.
 *
 * Claude does not accept audio, so speech-to-text uses an OpenAI transcription model reached through
 * the same Netlify AI Gateway (which injects OPENAI_API_KEY / OPENAI_BASE_URL). The adapter is isolated
 * here so another provider can be swapped in. If transcription is unavailable we say so — we never
 * pretend a recording was transcribed.
 */
export function transcriptionConfigured() {
  return Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_BASE_URL);
}

const MODELS = [process.env.MINUTA_TRANSCRIBE_MODEL, "gpt-4o-transcribe", "gpt-4o-mini-transcribe", "whisper-1"].filter(Boolean) as string[];

/**
 * @param prompt  Text that came just before this audio (the previous part of a call), which helps the
 *                model keep names and wording consistent across parts.
 * @param allowEmpty  A part of a live call can be silence; return "" instead of failing.
 */
export async function transcribeAudio(file: File, opts: { prompt?: string; allowEmpty?: boolean } = {}): Promise<{ text: string; model: string }> {
  if (!transcriptionConfigured()) {
    throw new AIUnavailableError(
      "Audio transcription is not available in this deployment (no transcription model is reachable through the AI Gateway). Paste or upload a transcript instead.",
    );
  }
  const client = new OpenAI({ maxRetries: 0, timeout: 50_000 }) // must finish inside the 60 s function limit;
  const upload = await toFile(Buffer.from(await file.arrayBuffer()), file.name || "audio.webm", { type: file.type || "audio/webm" });
  let lastError: unknown;
  for (const model of MODELS) {
    try {
      const result = await client.audio.transcriptions.create({ file: upload, model, ...(opts.prompt ? { prompt: opts.prompt } : {}) });
      const text = (typeof result === "string" ? result : result.text)?.trim();
      if (!text) {
        if (opts.allowEmpty) return { text: "", model };
        throw new Error("Empty transcription");
      }
      return { text, model };
    } catch (error) {
      lastError = error;
      if (error instanceof OpenAI.NotFoundError || (error instanceof OpenAI.BadRequestError && /model/i.test(error.message))) continue;
      break;
    }
  }
  console.error("[minuta] transcription failed:", lastError instanceof Error ? lastError.message : lastError);
  throw new AIUnavailableError("The audio could not be transcribed through the AI Gateway. Try a shorter recording, or paste the transcript instead.");
}
