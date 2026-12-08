import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AIUnavailableError } from "./ai/client";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const json = (data: unknown, init?: number | ResponseInit) =>
  NextResponse.json(data, typeof init === "number" ? { status: init } : init);

/** Wrap a route handler with uniform error handling (validation, auth, AI availability). */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (error) {
      if (error instanceof HttpError) {
        return json({ error: error.message, details: error.details }, error.status);
      }
      if (error instanceof z.ZodError) {
        return json({ error: "Invalid request", details: z.flattenError(error) }, 400);
      }
      if (error instanceof AIUnavailableError) {
        return json({ error: error.message, code: "ai_unavailable" }, 503);
      }
      // Never log request bodies (they can contain full meeting transcripts).
      console.error("[minuta] unhandled error:", error instanceof Error ? `${error.name}: ${error.message}` : error);
      return json({ error: "Something went wrong on our side. Please try again." }, 500);
    }
  };
}

export async function readJson<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "Request body must be JSON");
  }
  return schema.parse(body);
}

export function assertUuid(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Not found");
}
