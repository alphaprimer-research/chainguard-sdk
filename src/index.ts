/**
 * AlphaPrimer ChainGuard — official JavaScript/TypeScript SDK.
 *
 * Real-time multi-chain DeFi exploit intelligence: WebSocket streams,
 * historical incidents, on-demand analysis, address reputation,
 * protected watchlists, and signed webhooks.
 *
 * @packageDocumentation
 * @see https://chainguard.alphaprimer.com/docs
 */

export { ChainGuard } from "./client.js";
export type { ChainGuardOptions, WebhookConfigureRequest } from "./client.js";

export { ChainGuardStream } from "./websocket.js";
export type { StreamName, StreamOptions, StreamEvents } from "./websocket.js";

export {
  ChainGuardError,
  ChainGuardApiError,
  ChainGuardAuthError,
  ChainGuardRateLimitError,
  ChainGuardNetworkError,
} from "./errors.js";

export type {
  ChainId,
  AlertKind,
  Severity,
  RiskTier,
  AttackEvent,
  Incident,
  IncidentListResponse,
  IncidentDetail,
  ErrorResponse,
  WatchlistItem,
  WatchlistAddRequest,
  WebhookFormat,
  WebhookEndpoint,
  WebhookConfig,
  WebhookDelivery,
  AnalyzeRequest,
  AnalyzeResponse,
  AnalyzeJobStatus,
  ChainHealth,
  HealthResponse,
  StatsResponse,
  MeResponse,
  ListParams,
  IncidentListParams,
  LiquidationListParams,
  PositionListParams,
} from "./types.js";

export const VERSION = "1.0.0";
