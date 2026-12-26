/**
 * AlphaPrimer ChainGuard — TypeScript type definitions.
 *
 * These types mirror the public ChainGuard API schema (OpenAPI 3.1, v2.1.0).
 * @see https://chainguard.alphaprimer.com/docs
 */

/** A monitored blockchain network identifier. */
export type ChainId =
  | "eth"
  | "bsc"
  | "base"
  | "arb"
  | "polygon"
  | "op"
  | "avax"
  | "hyperliquid"
  | "robinhood"
  | "sol";

/** Classification of a delivered alert. */
export type AlertKind =
  | "confirmed_attack"
  | "confirmed_exploit"
  | "raw_attack"
  | "pre_attack"
  | "liquidation";

/** Severity assigned to a detected incident. */
export type Severity = "low" | "medium" | "high" | "critical";

/** Risk tier for a tracked lending/perp position. */
export type RiskTier = "CRITICAL" | "ELEVATED" | "WATCH" | "HEALTHY";

/**
 * A single structured exploit/threat event as delivered over WebSocket
 * and returned by the historical incidents endpoints.
 */
export interface AttackEvent {
  /** Schema version of the event payload. */
  schema_version: string;
  /** Monotonic per-stream sequence number (use for gap-free replay). */
  seq: number;
  /** Globally unique event identifier. */
  event_id: string;
  /** Stream classification of the event. */
  alert_kind: AlertKind;
  /** Internal incident identifier. */
  incident_id: string;
  /** Network identifier. */
  network: ChainId | string;
  /** Human-readable network name. */
  chain_name: string;
  /** Transaction hash of the exploit. */
  transaction_hash: string;
  /** Block number in which the exploit executed. */
  block_number: number;
  /** ISO-8601 timestamp of detection. */
  timestamp: string;
  /** Estimated USD loss. */
  estimated_loss_usd: number;
  /** Assigned severity. */
  severity: Severity;
  /** Attack classification (e.g. reentrancy, price manipulation). */
  attack_type: string;
  /** Targeted protocol name, when identified. */
  protocol: string;
  /** Victim contract address, when identified. */
  victim_address: string | null;
  /** Attacker address, when identified. */
  attacker_address: string | null;
  /** Block explorer URL for the transaction. */
  explorer_url: string;
  /** Populated when the event matched the caller's protected watchlist. */
  protected_match: Record<string, unknown> | null;
  /** True for synthetic test alerts. */
  is_test: boolean;
}

/** Rich event payload attached to an {@link Incident}. */
export interface IncidentData {
  /** Estimated USD loss for the incident. */
  estimatedUsd?: number;
  /** Attacker net USD profit. */
  actorNetUsd?: number;
  /** Maximum drain observed. */
  maxDrainUsd?: number;
  /** Fraction of victim TVL drained (0..1). */
  tvlDrainRatio?: number;
  title?: string;
  summary?: string;
  plainExplanation?: string;
  verdictCode?: string;
  severity?: string;
  explorerUrl?: string;
  txHash?: string;
  victimLabel?: string;
  protocolHint?: string;
  [key: string]: unknown;
}

/**
 * A confirmed exploit incident as returned by the REST incidents endpoints.
 * Richer than {@link AttackEvent} — includes forensic metadata.
 */
export interface Incident {
  type: "incident";
  alert_kind: AlertKind;
  /** Monotonic sequence number. */
  seq: number;
  incident_id: string;
  incident_group_id: string;
  is_aftershock: boolean;
  aftershock_of: string | null;
  /** Full network name (e.g. "ethereum"). */
  network: string;
  /** Short chain id (e.g. "eth"). */
  chain: string;
  severity: string;
  attack_type: string;
  /** Access scope, e.g. "permissionless_anyone". */
  access_scope: string;
  permissionless_reproducible: boolean;
  access_control_proof: string;
  category: string;
  /** Human-readable exploit classification. */
  exploit_type: string;
  transaction_hash: string;
  exploit_address: string;
  block_number: number;
  /** Unix seconds. */
  block_timestamp: number;
  proc_time: string;
  detected_at: string;
  latency_ms: number;
  attacker_address: string;
  input: string;
  balance_change: number;
  matched_traces: string;
  matched_logs: string;
  matched_selectors: string;
  victim_address: string;
  protocols: Record<string, unknown>;
  protected_match: boolean;
  funding_clue: string;
  /** Rich event payload (keys vary by detail level). */
  data: IncidentData;
  victim_protocol: string;
  victim_label: string;
  llm_explanation: string;
  circuit_breaker: Record<string, unknown>;
  pipeline_stage: string;
  ai_verified: boolean;
}

/** Paginated response for `GET /api/v1/incidents`. */
export interface IncidentListResponse {
  ok: boolean;
  total: number;
  count: number;
  feed: string;
  category: string;
  limit: number;
  offset: number;
  detail: string;
  next_cursor: string | null;
  latest_seq: number;
  items: Incident[];
}

/** Detail level for incident queries. */
export type IncidentDetail = "compact" | "full";

/** Standard error envelope returned by the API. */
export interface ErrorResponse {
  ok: false;
  error: string;
  message?: string;
}

/** A saved protected address. */
export interface WatchlistItem {
  address: string;
  label?: string;
  protocol?: string;
  network?: string;
  created_at?: number;
}

/** Request payload for adding watchlist entries. */
export interface WatchlistAddRequest {
  address: string;
  label?: string;
  protocol?: string;
  network?: string;
}

/** Webhook output format. */
export type WebhookFormat = "raw" | "slack" | "discord";

/** A single webhook endpoint. */
export interface WebhookEndpoint {
  url: string;
  format?: WebhookFormat;
  enabled?: boolean;
  secret?: string;
}

/** Signed webhook configuration. */
export interface WebhookConfig {
  enabled: boolean;
  format: WebhookFormat;
  primary?: string | null;
  secondary?: string | null;
  endpoints?: WebhookEndpoint[];
  events?: string[];
  paused_until?: number | null;
  consecutive_failures?: number;
}

/** Result of a webhook delivery attempt. */
export interface WebhookDelivery {
  id: string;
  url: string;
  status: number | null;
  delivered_at: number;
  ok: boolean;
  error?: string | null;
}

/** Request for on-demand transaction analysis. */
export interface AnalyzeRequest {
  txHash: string;
  chain?: string;
  network?: string;
}

/** Response for a synchronous analysis request. */
export interface AnalyzeResponse {
  ok: boolean;
  jobId?: string;
  status?: string;
  result?: AttackEvent | null;
}

/** Status of an async analysis job. */
export interface AnalyzeJobStatus {
  ok: boolean;
  jobId: string;
  status: "pending" | "running" | "complete" | "failed";
  result?: AttackEvent | null;
  error?: string | null;
}

/** Engine health snapshot for a single chain. */
export interface ChainHealth {
  chain: string;
  name: string;
  status: string;
  head_block: number;
  last_processed_block: number;
  lag_blocks: number;
  lag_sec: number;
  updated_at: string;
}

/** Aggregate engine health. */
export interface HealthResponse {
  ok: boolean;
  schema_version: string;
  uptime_sec: number;
  latest_seq: number;
  chains_count: number;
  chains: ChainHealth[];
}

/** Aggregate exploit statistics. */
export interface StatsResponse {
  ok: boolean;
  monitored_chains: string[];
  windows: Record<string, { count: number; total_usd: number }>;
  liquidations?: Record<string, number>;
  by_chain?: Array<{ chain: string; name: string; total_count: number; total_usd: number }>;
  top_categories?: Array<{ category: string; count: number; total_usd: number }>;
}

/** API key status. */
export interface MeResponse {
  ok: boolean;
  tier?: string;
  scope?: string;
  expires_at?: number | null;
  ws_sessions?: number;
  watchlist_size?: number;
  webhook_enabled?: boolean;
}

/** Pagination parameters shared by list endpoints. */
export interface ListParams {
  limit?: number;
  offset?: number;
}

/** Parameters for querying historical incidents. */
export interface IncidentListParams extends ListParams {
  chain?: string;
  network?: string;
  severity?: Severity | string;
  category?: string;
  minUsd?: number;
  since?: number;
  until?: number;
  detail?: IncidentDetail;
  collapseAftershocks?: boolean;
}

/** Parameters for querying liquidations. */
export interface LiquidationListParams extends ListParams {
  network?: string;
  since?: number;
}

/** Parameters for querying at-risk positions. */
export interface PositionListParams extends ListParams {
  network?: string;
  riskTier?: RiskTier | string;
}
