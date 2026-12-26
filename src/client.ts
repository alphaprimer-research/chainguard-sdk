/**
 * AlphaPrimer ChainGuard — main client.
 */
import { request, type HttpConfig } from "./http.js";
import { ChainGuardStream, type StreamName, type StreamOptions } from "./websocket.js";
import type {
  AnalyzeJobStatus,
  AnalyzeRequest,
  AnalyzeResponse,
  AttackEvent,
  HealthResponse,
  Incident,
  IncidentListParams,
  IncidentListResponse,
  LiquidationListParams,
  ListParams,
  MeResponse,
  PositionListParams,
  StatsResponse,
  WatchlistAddRequest,
  WatchlistItem,
  WebhookConfig,
  WebhookDelivery,
  WebhookEndpoint,
  WebhookFormat,
} from "./types.js";

const DEFAULT_BASE_URL = "https://chainguard.alphaprimer.com";
const DEFAULT_TIMEOUT_MS = 30_000;
const SDK_VERSION = "1.0.0";

export interface ChainGuardOptions {
  /** Full-tier API key (cg_live_...). Required. */
  apiKey: string;
  /** API base URL. Defaults to the production gateway. */
  baseUrl?: string;
  /** Per-request timeout in ms (default 30000). */
  timeoutMs?: number;
  /** Custom fetch implementation (defaults to global fetch). */
  fetch?: typeof fetch;
  /** Custom WebSocket implementation (defaults to global WebSocket). */
  WebSocketImpl?: typeof WebSocket;
}

export interface WebhookConfigureRequest {
  url: string;
  format?: WebhookFormat;
  secret?: string;
  events?: string[];
  secondaryUrl?: string;
  endpoints?: WebhookEndpoint[];
}

/**
 * Client for the AlphaPrimer ChainGuard API.
 *
 * @example
 * ```ts
 * import { ChainGuard } from "@alphaprimer_research/chainguard";
 * const cg = new ChainGuard({ apiKey: process.env.CG_API_KEY! });
 * const feed = cg.stream("confirmed");
 * feed.on("incident", (e) => console.log(e.protocol, e.estimated_loss_usd));
 * ```
 */
export class ChainGuard {
  private readonly http: HttpConfig;
  private readonly wsBaseUrl: string;
  private readonly WebSocketImpl?: typeof WebSocket;
  private readonly timeoutMs: number;

  readonly incidents: IncidentsResource;
  readonly liquidations: LiquidationsResource;
  readonly analyze: AnalyzeResource;
  readonly watchlist: WatchlistResource;
  readonly webhook: WebhookResource;

  constructor(options: ChainGuardOptions) {
    if (!options || typeof options.apiKey !== "string" || options.apiKey.trim() === "") {
      throw new Error("ChainGuard: `apiKey` is required (a Full-tier cg_live_... key).");
    }
    const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    const globalFetch = (globalThis as { fetch?: typeof fetch }).fetch;
    const fetchImpl = options.fetch ?? globalFetch;
    if (!fetchImpl) {
      throw new Error("ChainGuard: no global fetch available. Pass a `fetch` implementation.");
    }
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.WebSocketImpl = options.WebSocketImpl;
    this.wsBaseUrl = baseUrl.replace(/^http/, "ws");
    this.http = {
      baseUrl,
      apiKey: options.apiKey,
      timeoutMs: this.timeoutMs,
      userAgent: `alphaprimer-chainguard-sdk/${SDK_VERSION}`,
      fetchImpl,
    };

    this.incidents = new IncidentsResource(this.http);
    this.liquidations = new LiquidationsResource(this.http);
    this.analyze = new AnalyzeResource(this.http);
    this.watchlist = new WatchlistResource(this.http);
    this.webhook = new WebhookResource(this.http);
  }

  /** Engine health and per-chain block progress. */
  health(): Promise<HealthResponse> {
    return request<HealthResponse>(this.http, { method: "GET", path: "/api/v1/health" });
  }

  /** Current API key status, tier, expiry, sessions, and watchlist size. */
  me(): Promise<MeResponse> {
    return request<MeResponse>(this.http, { method: "GET", path: "/api/v1/me" });
  }

  /** Aggregate exploit metrics across 24h / 7d / 30d / all-time windows. */
  stats(): Promise<StatsResponse> {
    return request<StatsResponse>(this.http, { method: "GET", path: "/api/v1/stats" });
  }

  /** Recent mixer-funded / high-conviction pre-attack events. */
  preAttacks(params: ListParams = {}): Promise<{ ok: boolean; events: AttackEvent[] }> {
    return request(this.http, {
      method: "GET",
      path: "/api/v1/pre-attacks",
      query: { limit: params.limit, offset: params.offset },
    });
  }

  /** Catch-up replay of missed WebSocket events by sequence number. */
  replay(params: { sinceSeq: number; limit?: number; stream?: StreamName }): Promise<{ ok: boolean; events: AttackEvent[] }> {
    return request(this.http, {
      method: "GET",
      path: "/api/v1/replay",
      query: { since_seq: params.sinceSeq, limit: params.limit, stream: params.stream },
    });
  }

  /** Address / contract threat profile. */
  address(address: string): AddressResource {
    return new AddressResource(this.http, address);
  }

  /** Push a synthetic test alert to your own configured channels. */
  testAlert(): Promise<{ ok: boolean }> {
    return request(this.http, { method: "POST", path: "/api/v1/test-alert" });
  }

  /** Rotate the API key with a configurable overlap grace period. */
  rotateKey(opts: { graceSeconds?: number; revokeImmediately?: boolean } = {}): Promise<{ ok: boolean; new_api_key: string }> {
    return request(this.http, {
      method: "POST",
      path: "/api/v1/key/rotate",
      body: { grace_seconds: opts.graceSeconds, revoke_immediately: opts.revokeImmediately ?? false },
    });
  }

  /**
   * Open a real-time WebSocket stream.
   * @param stream One of "confirmed" | "attacks" | "pre_attack" | "liquidations".
   */
  stream(stream: StreamName, opts: Partial<Pick<StreamOptions, "reconnect" | "maxReconnectDelayMs" | "sinceSeq">> = {}): ChainGuardStream {
    return new ChainGuardStream({
      wsBaseUrl: this.wsBaseUrl,
      apiKey: this.http.apiKey,
      stream,
      WebSocketImpl: this.WebSocketImpl,
      ...opts,
    });
  }
}

class IncidentsResource {
  constructor(private readonly http: HttpConfig) {}

  /** Query historical and recent confirmed exploits. */
  list(params: IncidentListParams = {}): Promise<IncidentListResponse> {
    return request<IncidentListResponse>(this.http, {
      method: "GET",
      path: "/api/v1/incidents",
      query: {
        limit: params.limit,
        offset: params.offset,
        chain: params.chain,
        network: params.network,
        severity: params.severity,
        category: params.category,
        min_usd: params.minUsd,
        since: params.since,
        until: params.until,
        detail: params.detail,
        collapse_aftershocks: params.collapseAftershocks,
      },
    });
  }

  /** O(1) indexed forensic lookup for a single incident by ID or tx hash. */
  get(idOrTx: string): Promise<{ ok: boolean; incident: Incident }> {
    return request<{ ok: boolean; incident: Incident }>(this.http, {
      method: "GET",
      path: `/api/v1/incidents/${encodeURIComponent(idOrTx)}`,
    });
  }
}

class LiquidationsResource {
  constructor(private readonly http: HttpConfig) {}

  /** Multi-chain DeFi lending & perpetual liquidation events. */
  list(params: LiquidationListParams = {}): Promise<{ ok: boolean; liquidations: unknown[] }> {
    return request(this.http, {
      method: "GET",
      path: "/api/v1/liquidations",
      query: { limit: params.limit, offset: params.offset, network: params.network, since: params.since },
    });
  }

  /** Real-time at-risk borrowing positions. */
  positions(params: PositionListParams = {}): Promise<{ ok: boolean; positions: unknown[] }> {
    return request(this.http, {
      method: "GET",
      path: "/api/v1/liquidations/positions",
      query: { limit: params.limit, offset: params.offset, network: params.network, risk_tier: params.riskTier },
    });
  }
}

class AnalyzeResource {
  constructor(private readonly http: HttpConfig) {}

  /** On-demand real-time exploit analysis for a single transaction. */
  transaction(req: AnalyzeRequest): Promise<AnalyzeResponse> {
    return request(this.http, { method: "POST", path: "/api/v1/analyze", body: req });
  }

  /** Batch on-demand analysis (up to 10 transactions per request). */
  batch(requests: AnalyzeRequest[]): Promise<{ ok: boolean; jobs: AnalyzeResponse[] }> {
    return request(this.http, { method: "POST", path: "/api/v1/analyze/batch", body: { requests } });
  }

  /** Poll the status/result of an async analysis job. */
  status(jobId: string): Promise<AnalyzeJobStatus> {
    return request(this.http, { method: "GET", path: `/api/v1/analyze/${encodeURIComponent(jobId)}` });
  }
}

class WatchlistResource {
  constructor(private readonly http: HttpConfig) {}

  /** List saved protected addresses. */
  list(): Promise<{ ok: boolean; watchlist: WatchlistItem[] }> {
    return request(this.http, { method: "GET", path: "/api/v1/watchlist" });
  }

  /** Add or update protected addresses (hot-synced to open sockets). */
  add(items: WatchlistAddRequest | WatchlistAddRequest[]): Promise<{ ok: boolean; watchlist: WatchlistItem[] }> {
    return request(this.http, {
      method: "POST",
      path: "/api/v1/watchlist",
      body: Array.isArray(items) ? { items } : { items: [items] },
    });
  }

  /** Remove a single protected address. */
  remove(address: string): Promise<{ ok: boolean }> {
    return request(this.http, { method: "DELETE", path: `/api/v1/watchlist/${encodeURIComponent(address)}` });
  }

  /** Clear the entire watchlist. */
  clear(): Promise<{ ok: boolean }> {
    return request(this.http, { method: "DELETE", path: "/api/v1/watchlist" });
  }
}

class WebhookResource {
  constructor(private readonly http: HttpConfig) {}

  /** Inspect the current signed-webhook configuration. */
  get(): Promise<{ ok: boolean; webhook: WebhookConfig }> {
    return request(this.http, { method: "GET", path: "/api/v1/webhook" });
  }

  /** Configure an HTTPS HMAC-SHA256 signed webhook. */
  configure(req: WebhookConfigureRequest): Promise<{ ok: boolean; webhook: WebhookConfig }> {
    return request(this.http, { method: "POST", path: "/api/v1/webhook", body: req });
  }

  /** Disable primary and secondary webhooks. */
  disable(): Promise<{ ok: boolean }> {
    return request(this.http, { method: "DELETE", path: "/api/v1/webhook" });
  }

  /** Inspect recent signed webhook delivery outcomes. */
  deliveries(): Promise<{ ok: boolean; deliveries: WebhookDelivery[] }> {
    return request(this.http, { method: "GET", path: "/api/v1/webhook/deliveries" });
  }

  /** Manually clear the webhook circuit-breaker pause and resume delivery. */
  resume(): Promise<{ ok: boolean }> {
    return request(this.http, { method: "POST", path: "/api/v1/webhook/resume" });
  }

  /** Re-sign and redeliver a stored delivery. */
  redeliver(deliveryId: string): Promise<{ ok: boolean }> {
    return request(this.http, { method: "POST", path: `/api/v1/webhook/redeliver/${encodeURIComponent(deliveryId)}` });
  }
}

class AddressResource {
  constructor(
    private readonly http: HttpConfig,
    private readonly address: string,
  ) {}

  /** Instant address/contract threat profile (attacker, victim, deployer, labels). */
  profile(): Promise<{ ok: boolean; address: string; profile: Record<string, unknown> }> {
    return request(this.http, { method: "GET", path: `/api/v1/address/${encodeURIComponent(this.address)}` });
  }
}
