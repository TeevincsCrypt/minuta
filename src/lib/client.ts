"use client";
import useSWR, { mutate as globalMutate, type SWRConfiguration } from "swr";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(path, {
    ...rest,
    headers: { ...(json !== undefined ? { "content-type": "application/json" } : {}), ...rest.headers },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const body = (data ?? {}) as { error?: string; code?: string };
    throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`, body.code);
  }
  return data as T;
}

const fetcher = (url: string) => api(url);

export function useApi<T>(path: string | null, config?: SWRConfiguration<T>) {
  return useSWR<T>(path, fetcher as (url: string) => Promise<T>, { revalidateOnFocus: false, keepPreviousData: true, ...config });
}

/** Revalidate every cached API response (after a mutation that can affect many views). */
export const refreshAll = () => globalMutate((key) => typeof key === "string" && key.startsWith("/api/"));
