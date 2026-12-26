/**
 * AlphaPrimer ChainGuard — error types.
 */

/** Base error for all ChainGuard SDK failures. */
export class ChainGuardError extends Error {
  override name = "ChainGuardError";
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
  }
}

/** Thrown when the API responds with a non-2xx status. */
export class ChainGuardApiError extends ChainGuardError {
  override name = "ChainGuardApiError";
  /** HTTP status code. */
  readonly status: number;
  /** Machine-readable error code from the API (e.g. INVALID_API_KEY). */
  readonly code: string;
  /** Raw response body, when parseable. */
  readonly body: unknown;

  constructor(status: number, code: string, message: string, body: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Thrown when the API key is missing or invalid. */
export class ChainGuardAuthError extends ChainGuardApiError {
  override name = "ChainGuardAuthError";
}

/** Thrown when the client is rate limited. */
export class ChainGuardRateLimitError extends ChainGuardApiError {
  override name = "ChainGuardRateLimitError";
  /** Seconds to wait before retrying, when provided by the API. */
  readonly retryAfterSec: number | null;

  constructor(status: number, code: string, message: string, body: unknown, retryAfterSec: number | null) {
    super(status, code, message, body);
    this.retryAfterSec = retryAfterSec;
  }
}

/** Thrown when a network/transport failure occurs. */
export class ChainGuardNetworkError extends ChainGuardError {
  override name = "ChainGuardNetworkError";
}
