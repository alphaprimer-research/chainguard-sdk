# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-26

### Added

- **`ChainGuard` client** — typed REST client for the AlphaPrimer ChainGuard API (OpenAPI 3.1).
- **WebSocket streams** — `confirmed`, `attacks`, `pre_attack`, `liquidations`, with automatic
  reconnection, exponential backoff, and gap-free sequence replay.
- **Resources**
  - `health()` — engine and per-chain block progress.
  - `me()` — API key status, tier, expiry, sessions.
  - `stats()` — aggregate exploit metrics (24h / 7d / 30d / all-time).
  - `incidents.list()` / `incidents.get()` — confirmed exploits with forensic detail.
  - `liquidations.list()` / `liquidations.positions()` — liquidations and at-risk positions.
  - `analyze.transaction()` / `.batch()` / `.status()` — on-demand exploit analysis.
  - `address(addr).profile()` — address / contract threat profile.
  - `watchlist.list()` / `.add()` / `.remove()` / `.clear()` — protected addresses.
  - `webhook.get()` / `.configure()` / `.disable()` / `.deliveries()` / `.resume()` / `.redeliver()` — signed HMAC-SHA256 webhooks.
  - `replay()` — HTTP catch-up replay by sequence number.
  - `preAttacks()` — recent mixer-funded pre-attack events.
  - `rotateKey()` / `testAlert()` — key rotation and synthetic test alerts.
- **Full TypeScript types** — `AttackEvent`, `Incident`, `HealthResponse`, `StatsResponse`, and more.
- **Typed errors** — `ChainGuardApiError`, `ChainGuardAuthError`, `ChainGuardRateLimitError`, `ChainGuardNetworkError`.
- **Dual builds** — ESM (`index.js`) and CommonJS (`index.cjs`) with declaration files.
- **Examples** — real-time exploit monitor and historical incidents report.

[1.0.0]: https://github.com/alphaprimer-research/chainguard-sdk/releases/tag/v1.0.0
