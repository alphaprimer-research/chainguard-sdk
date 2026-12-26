/**
 * AlphaPrimer ChainGuard — internal HTTP transport.
 * @internal
 */
import { ChainGuardApiError, ChainGuardAuthError, ChainGuardNetworkError, ChainGuardRateLimitError } from "./errors.js";
import type { ErrorResponse } from "./types.js";

export interface HttpConfig {
  baseUrl: string;
  apiKey: string;
  timeoutMs: number;
  userAgent: string;
  fetchImpl: typeof fetch;
}

export interface RequestOptions {
  method: "GET" | "POST" | "DELETE";
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  /** Return the raw Response instead of parsed JSON (used by nothing yet, reserved). */
  raw?: boolean;
}

/** Internal, low-level request runner. Not part of the public API. */
export async function request<T>(cfg: HttpConfig, opts: RequestOptions): Promise<T> {
  const url = new URL(opts.path, cfg.baseUrl);
  if (opts.query) {
    for (const [k, v] of Object.entries(opts.query)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
  }

  const headers: Record<string, string> = {
    "x-api-key": cfg.apiKey,
    "accept": "application/json",
    "user-agent": cfg.userAgent,
  };
  if (opts.body !== undefined) headers["content-type"] = "application/json";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

  let res: Response;
  try {
    res = await cfg.fetchImpl(url.toString(), {
      method: opts.method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === "AbortError") {
      throw new ChainGuardNetworkError(`Request timed out after ${cfg.timeoutMs}ms: ${opts.method} ${opts.path}`);
    }
    throw new ChainGuardNetworkError(
      `Network request failed: ${opts.method} ${opts.path}: ${err instanceof Error ? err.message : String(err)}`,
      { cause: err },
    );
  }
  clearTimeout(timer);

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (res.ok) {
    return parsed as T;
  }

  const errBody = (parsed && typeof parsed === "object" ? parsed : {}) as Partial<ErrorResponse>;
  const code = typeof errBody.error === "string" ? errBody.error : `HTTP_${res.status}`;
  const message =
    typeof errBody.message === "string" && errBody.message
      ? errBody.message
      : `${opts.method} ${opts.path} failed with status ${res.status}`;

  if (res.status === 401) {
    throw new ChainGuardAuthError(res.status, code, message, parsed);
  }
  if (res.status === 429) {
    const retryAfter = res.headers.get("retry-after");
    throw new ChainGuardRateLimitError(res.status, code, message, parsed, retryAfter ? Number(retryAfter) : null);
  }
  throw new ChainGuardApiError(res.status, code, message, parsed);
}
