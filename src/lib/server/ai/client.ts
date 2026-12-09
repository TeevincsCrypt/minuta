import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

/**
 * All MINUTA intelligence goes through Netlify AI Gateway.
 *
 * On Netlify, the AI Gateway injects ANTHROPIC_API_KEY and ANTHROPIC_BASE_URL into every function
 * (Next.js route handlers run as Netlify Functions), so the official Anthropic SDK is routed through
 * the gateway with no keys of our own. Locally, `netlify dev` injects the same variables for a linked
 * site. We never fall back to another provider: if the gateway is not configured, AI features report
 * that clearly instead.
 */
export class AIUnavailableError extends Error {
  constructor(message = "AI is not available: Netlify AI Gateway is not configured for this environment.") {
    super(message);
  }
}

export class AIOutputError extends Error {}

export function gatewayConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_BASE_URL);
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!gatewayConfigured()) throw new AIUnavailableError();
  // No automatic retries: every call must fit inside the 60-second Netlify Functions limit (see BUDGET_MS).
  client ??= new Anthropic({ maxRetries: 0, timeout: BUDGET_MS });
  return client;
}

/** Total time an AI-backed request may spend talking to the gateway (functions stop at 60 s). */
const BUDGET_MS = 52_000;
const remaining = (deadline: number) => deadline - Date.now();

// Preferred model first; the gateway's catalogue decides which are available. MINUTA_AI_MODEL overrides.
// Sonnet leads because synchronous functions have a 60-second ceiling and it answers fastest at this quality.
const MODEL_CANDIDATES = [
  process.env.MINUTA_AI_MODEL,
  "claude-sonnet-5-5",
  "claude-sonnet-4-6",
  "claude-opus-5-5",
  "claude-sonnet-4-5",
  "claude-haiku-4-5",
].filter((m): m is string => Boolean(m));

let workingModel: string | null = null;

const supportsEffort = (model: string) => /claude-(opus|sonnet|haiku|fable)-5/.test(model);

function isModelUnavailable(error: unknown): boolean {
  if (error instanceof Anthropic.NotFoundError) return true;
  if (error instanceof Anthropic.BadRequestError || error instanceof Anthropic.PermissionDeniedError) {
    return /model/i.test(error.message);
  }
  return false;
}

function isFormatUnsupported(error: unknown): boolean {
  return (
    error instanceof Anthropic.BadRequestError &&
    /output_config|output_format|format|json_schema|schema|effort/i.test(error.message) &&
    !/model:/i.test(error.message)
  );
}

type CallOptions = {
  system: string;
  messages: Anthropic.MessageParam[];
  maxTokens?: number;
  effort?: "low" | "medium" | "high";
  format?: ReturnType<typeof zodOutputFormat>;
  deadline?: number;
};

async function callWithModelFallback(opts: CallOptions): Promise<{ message: Anthropic.Message; model: string }> {
  const ai = getClient();
  const deadline = opts.deadline ?? Date.now() + BUDGET_MS;
  const candidates = workingModel ? [workingModel, ...MODEL_CANDIDATES.filter((m) => m !== workingModel)] : MODEL_CANDIDATES;
  let lastError: unknown;
  for (const model of candidates) {
    const outputConfig: Record<string, unknown> = {};
    if (opts.format) outputConfig.format = opts.format;
    if (opts.effort && supportsEffort(model)) outputConfig.effort = opts.effort;
    if (remaining(deadline) < 4_000) break;
    try {
      const message = await ai.messages.create({
        model,
        max_tokens: opts.maxTokens ?? 16000,
        system: opts.system,
        messages: opts.messages,
        ...(Object.keys(outputConfig).length ? { output_config: outputConfig } : {}),
      } as Anthropic.MessageCreateParamsNonStreaming, { timeout: remaining(deadline) });
      if (message.stop_reason === "refusal") {
        lastError = new AIOutputError("The model declined this request.");
        continue;
      }
      workingModel = model;
      return { message, model };
    } catch (error) {
      lastError = error;
      if (isModelUnavailable(error)) continue;
      if (opts.format && isFormatUnsupported(error)) {
        // Gateway/model without native structured outputs: retry the same model with prompt-enforced JSON.
        return callWithModelFallback({ ...opts, format: undefined, effort: undefined, deadline });
      }
      if (error instanceof Anthropic.AuthenticationError) {
        throw new AIUnavailableError("Netlify AI Gateway rejected the request (authentication). Check that AI features are enabled for this site.");
      }
      if (error instanceof Anthropic.RateLimitError) {
        throw new AIUnavailableError("The AI Gateway rate limit was reached. Please wait a moment and try again.");
      }
      if (error instanceof Anthropic.APIConnectionTimeoutError) {
        throw new AIUnavailableError("The AI took too long to respond. Please try again; very long transcripts may need to be split.");
      }
      if (error instanceof Anthropic.APIConnectionError) {
        throw new AIUnavailableError("Could not reach Netlify AI Gateway. Please try again.");
      }
      throw error;
    }
  }
  if (lastError instanceof AIOutputError) throw lastError;
  if (remaining(deadline) < 4_000) throw new AIUnavailableError("The AI took too long to respond. Please try again.");
  throw new AIUnavailableError("No supported Claude model is currently available through the AI Gateway.");
}

const textOf = (message: Anthropic.Message) =>
  message.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) throw new AIOutputError("Model did not return JSON");
  return JSON.parse(candidate.slice(start, end + 1));
}

/**
 * Ask Claude for structured output and validate it with Zod before anything is saved.
 * Uses native structured outputs where available, with a validated JSON fallback and one repair turn.
 */
export async function generateStructured<T extends z.ZodType>(args: {
  schema: T;
  system: string;
  prompt: string;
  maxTokens?: number;
  effort?: "low" | "medium" | "high";
}): Promise<{ data: z.infer<T>; model: string }> {
  const jsonSchema = JSON.stringify(z.toJSONSchema(args.schema));
  const system = `${args.system}\n\nRespond with a single JSON object that validates against this JSON Schema, and nothing else:\n${jsonSchema}`;
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: args.prompt }];
  const deadline = Date.now() + BUDGET_MS;

  const { message, model } = await callWithModelFallback({
    system,
    messages,
    deadline,
    maxTokens: args.maxTokens,
    effort: args.effort,
    format: zodOutputFormat(args.schema),
  });
  const raw = textOf(message);
  try {
    return { data: args.schema.parse(extractJson(raw)), model };
  } catch (firstError) {
    // A repair turn only if there's realistically time left for one.
    if (remaining(deadline) < 15_000) throw new AIOutputError("The AI returned an answer that did not match the expected structure. Please try again.");
    const reason = firstError instanceof z.ZodError ? z.prettifyError(firstError) : String(firstError);
    const repair = await callWithModelFallback({
      system,
      messages: [
        ...messages,
        { role: "assistant", content: raw || "{}" },
        { role: "user", content: `That output did not validate:\n${reason}\nReturn the corrected JSON object only.` },
      ],
      maxTokens: args.maxTokens,
      deadline,
    });
    try {
      return { data: args.schema.parse(extractJson(textOf(repair.message))), model: repair.model };
    } catch {
      throw new AIOutputError("The AI returned an answer that did not match the expected structure. Please try again.");
    }
  }
}

/** Free-text generation (assistant answers). */
export async function generateText(args: {
  system: string;
  messages: Anthropic.MessageParam[];
  maxTokens?: number;
  effort?: "low" | "medium" | "high";
}): Promise<{ text: string; model: string }> {
  const { message, model } = await callWithModelFallback(args);
  return { text: textOf(message), model };
}
