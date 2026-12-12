import "server-only";
import { GoogleGenAI, ThinkingLevel, type ThinkingConfig } from "@google/genai";
import OpenAI, { toFile } from "openai";
import { AIUnavailableError } from "./client";

/**
 * Audio transcription adapter, routed through Netlify AI Gateway.
 *
 * Claude does not accept audio, so speech-to-text uses another model on the same gateway. The gateway
 * only accepts JSON request bodies, so audio travels base64-encoded inside JSON:
 *   1. Gemini generateContent with inline audio (GEMINI_API_KEY / GOOGLE_GEMINI_BASE_URL are injected),
 *   2. OpenAI chat completions with an `input_audio` part (WAV or MP3 only),
 *   3. OpenAI's multipart transcription endpoint, which only works with a project's own OpenAI key.
 * The first provider and model that work are remembered for the life of the function instance.
 * If nothing works we say so — we never pretend a recording was transcribed.
 */
const hasGemini = () => Boolean(process.env.GEMINI_API_KEY && process.env.GOOGLE_GEMINI_BASE_URL);
const hasOpenAI = () => Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_BASE_URL);

export function transcriptionConfigured() {
  return hasGemini() || hasOpenAI();
}

const BUDGET_MS = 26_000; // synchronous functions are stopped at 30 s: answer (or fail cleanly) before that
const NO_SPEECH = "[no speech]";

const GEMINI_MODELS = [process.env.MINUTA_GEMINI_MODEL, "gemini-3-flash-preview", "gemini-flash-latest", "gemini-2.5-flash", "gemini-2.5-flash-lite"].filter(Boolean) as string[];
const OPENAI_AUDIO_MODELS = [process.env.MINUTA_AUDIO_MODEL, "gpt-audio-mini", "gpt-4o-mini-audio-preview", "gpt-audio", "gpt-4o-audio-preview"].filter(Boolean) as string[];
const OPENAI_STT_MODELS = [process.env.MINUTA_TRANSCRIBE_MODEL, "gpt-4o-transcribe", "gpt-4o-mini-transcribe", "whisper-1"].filter(Boolean) as string[];

type Attempt = { provider: "gemini" | "openai-audio" | "openai-stt"; model: string };
let remembered: Attempt | null = null;

function instructions(prompt?: string) {
  return [
    "Transcribe this meeting audio verbatim, in the language spoken.",
    "When you can tell different voices apart, start each change of speaker on a new line with a label such as \"Speaker 1:\", or the person's name if they are clearly introduced or addressed.",
    "Do not summarise, translate, add timestamps or notes, or describe sounds. Output only the transcript text.",
    `If there is no intelligible speech, output exactly ${NO_SPEECH}`,
    prompt ? `For continuity, this is how the previous part of the same meeting ended (do not repeat it):\n"""${prompt}"""` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** True when the error means "this model is not available here", so the next model is worth trying. */
function isModelMiss(error: unknown) {
  const status = (error as { status?: number })?.status;
  const message = error instanceof Error ? error.message : String(error);
  return status === 404 || ((status === 400 || status === 403) && /model/i.test(message));
}

function clean(text: string | undefined | null) {
  // Drop timestamps the model sometimes adds anyway ("00:12", "[01:05]") at the start of lines.
  const t = (text ?? "").replace(/^[ \t]*\[?\(?\d{1,2}:\d{2}(?::\d{2})?\)?\]?[ \t]*(?:[-–—][ \t]*)?/gm, "").trim();
  return t === NO_SPEECH || /^\[?no (intelligible )?speech\]?\.?$/i.test(t) ? "" : t;
}

/**
 * @param prompt  Text that came just before this audio (the previous part of a call), which helps the
 *                model keep names, speaker labels and wording consistent across parts.
 * @param allowEmpty  A part of a live call can be silence; return "" instead of failing.
 */
export async function transcribeAudio(file: File, opts: { prompt?: string; allowEmpty?: boolean } = {}): Promise<{ text: string; model: string }> {
  if (!transcriptionConfigured()) {
    throw new AIUnavailableError(
      "Audio transcription is not available in this deployment (no transcription model is reachable through the AI Gateway). Paste or upload a transcript instead.",
    );
  }
  const deadline = Date.now() + BUDGET_MS;
  const bytes = Buffer.from(await file.arrayBuffer());
  const mimeType = (file.type || "audio/webm").split(";")[0].trim();
  const format = /wav|wave/.test(mimeType) ? "wav" : /mpeg|mp3/.test(mimeType) ? "mp3" : null;

  const attempts: Attempt[] = [];
  if (hasGemini()) attempts.push(...GEMINI_MODELS.map((model) => ({ provider: "gemini" as const, model })));
  if (hasOpenAI() && format) attempts.push(...OPENAI_AUDIO_MODELS.map((model) => ({ provider: "openai-audio" as const, model })));
  if (hasOpenAI()) attempts.push(...OPENAI_STT_MODELS.map((model) => ({ provider: "openai-stt" as const, model })));
  if (remembered) {
    const r = remembered;
    const i = attempts.findIndex((a) => a.provider === r.provider && a.model === r.model);
    if (i > 0) attempts.unshift(...attempts.splice(i, 1));
  }

  const run = async ({ provider, model }: Attempt, timeout: number): Promise<string> => {
    if (provider === "gemini") {
      const ai = new GoogleGenAI({ httpOptions: { timeout, retryOptions: { attempts: 1 } } });
      const request = (thinkingConfig?: ThinkingConfig) =>
        ai.models.generateContent({
          model,
          contents: [{ role: "user", parts: [{ inlineData: { mimeType, data: bytes.toString("base64") } }, { text: instructions(opts.prompt) }] }],
          config: { temperature: 0, ...(thinkingConfig ? { thinkingConfig } : {}) },
        });
      // Transcription needs no reasoning; thinking only adds latency against the function time limit.
      const thinking: ThinkingConfig | undefined = /gemini-2\.5/.test(model) ? { thinkingBudget: 0 } : /flash/.test(model) ? { thinkingLevel: ThinkingLevel.MINIMAL } : undefined;
      try {
        return clean((await request(thinking)).text);
      } catch (error) {
        if (thinking && /think/i.test(error instanceof Error ? error.message : "")) return clean((await request()).text);
        throw error;
      }
    }
    const client = new OpenAI({ maxRetries: 0, timeout });
    if (provider === "openai-audio") {
      const res = await client.chat.completions.create({
        model,
        modalities: ["text"],
        temperature: 0,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: instructions(opts.prompt) },
              { type: "input_audio", input_audio: { data: bytes.toString("base64"), format: format as "wav" | "mp3" } },
            ],
          },
        ],
      });
      return clean(res.choices[0]?.message?.content);
    }
    const upload = await toFile(bytes, file.name || "audio.webm", { type: mimeType });
    const res = await client.audio.transcriptions.create({ file: upload, model, ...(opts.prompt ? { prompt: opts.prompt } : {}) });
    return clean(typeof res === "string" ? res : res.text);
  };

  let lastError: unknown;
  let skipProvider: Attempt["provider"] | null = null;
  for (const attempt of attempts) {
    if (attempt.provider === skipProvider) continue;
    const timeout = deadline - Date.now();
    if (timeout < 5_000) break;
    try {
      const text = await run(attempt, timeout);
      if (!text && !opts.allowEmpty) throw Object.assign(new Error("No speech was found in the recording."), { empty: true });
      remembered = attempt;
      return { text, model: attempt.model };
    } catch (error) {
      lastError = error;
      if ((error as { empty?: boolean }).empty) break;
      console.warn(`[minuta] transcription via ${attempt.provider}/${attempt.model} failed:`, error instanceof Error ? error.message.slice(0, 300) : error);
      // A missing model: try the next one. Anything else (auth, unsupported request, timeout): next provider.
      if (!isModelMiss(error)) skipProvider = attempt.provider;
    }
  }
  if ((lastError as { empty?: boolean })?.empty) throw new AIUnavailableError("No speech could be heard in this recording.");
  console.error("[minuta] transcription failed:", lastError instanceof Error ? lastError.message.slice(0, 300) : lastError);
  throw new AIUnavailableError("The audio could not be transcribed through the AI Gateway. Try a shorter recording, or paste the transcript instead.");
}
