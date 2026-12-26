# AlphaPrimer ChainGuard — JavaScript / TypeScript SDK

[![npm](https://img.shields.io/npm/v/@alphaprimer_research/chainguard.svg)](https://www.npmjs.com/package/@alphaprimer_research/chainguard)
[![CI](https://github.com/alphaprimer-research/chainguard-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/alphaprimer-research/chainguard-sdk/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178c6.svg)](https://www.typescriptlang.org)

Official SDK for **[AlphaPrimer ChainGuard](https://chainguard.alphaprimer.com)** — real-time, multi-chain DeFi exploit intelligence. Detect, verify, and act on on-chain attacks across ten networks through a typed, promise-based client.

- **Real-time WebSocket streams** — Dual-AI verified exploits, raw detections, pre-attack radar, liquidations
- **Historical & on-chain data** — incidents, statistics, address reputation, liquidations
- **On-demand analysis** — analyze any transaction for exploit indicators
- **Protected watchlists** — hot-synced to your open sockets
- **Signed webhooks** — HMAC-SHA256 delivery in raw JSON, Slack, or Discord format
- **Zero dependencies at runtime** except `ws` (Node < 22 fallback)
- Full **TypeScript** types, ESM + CJS, auto-reconnect with gap-free sequence replay

---

## Install

```bash
npm install @alphaprimer_research/chainguard
```

Requires Node.js 18+ (or any modern browser). A Full-tier ChainGuard API key (`cg_live_...`) is required — get one at [chainguard.alphaprimer.com/subscribe](https://chainguard.alphaprimer.com/subscribe).

---

## Quick start

```ts
import { ChainGuard } from "@alphaprimer_research/chainguard";

const cg = new ChainGuard({ apiKey: process.env.CG_API_KEY! });

// Real-time verified exploits
const feed = cg.stream("confirmed");
feed.on("incident", (e) => {
  console.log(e.chain_name, e.severity, e.estimated_loss_usd, e.protocol);
});

// Historical data
const { incidents } = await cg.incidents.list({ limit: 20, minUsd: 100_000 });
const stats = await cg.stats();
const profile = await cg.address("0x...").profile();
```

---

## WebSocket streams

| Stream | Description |
| --- | --- |
| `confirmed` | Dual-AI verified protocol exploits (highest precision) |
| `attacks` | Immediate Stage-2 conservation anomalies |
| `pre_attack` | Malicious contract deployment detected before execution |
| `liquidations` | Real-time lending / perpetual liquidations |

```ts
const feed = cg.stream("confirmed", {
  reconnect: true,          // auto-reconnect (default true)
  maxReconnectDelayMs: 30000,
  sinceSeq: 123456,         // resume after a known sequence number
});

feed.on("open", () => console.log("connected"));
feed.on("incident", (e) => handleExploit(e));
feed.on("reconnect", ({ attempt, delayMs }) => console.log(`retry #${attempt} in ${delayMs}ms`));
feed.on("error", (err) => console.error(err));
feed.on("close", ({ code, willReconnect }) => console.log(code, willReconnect));

// later
feed.close();
```

The stream tracks `seq` automatically and replays any gap on reconnect — no missed events.

---

## REST resources

| Resource | Methods |
| --- | --- |
| `cg.health()` | Engine + per-chain block progress |
| `cg.me()` | API key status, tier, expiry, sessions |
| `cg.stats()` | Aggregate exploit metrics (24h / 7d / 30d / all-time) |
| `cg.preAttacks(opts)` | Recent mixer-funded pre-attack events |
| `cg.replay(opts)` | HTTP catch-up replay by sequence number |
| `cg.address(addr).profile()` | Address / contract threat profile |
| `cg.incidents.list(opts)` / `.get(idOrTx)` | Confirmed exploits |
| `cg.liquidations.list(opts)` / `.positions(opts)` | Liquidations & at-risk positions |
| `cg.analyze.transaction(req)` / `.batch(reqs)` / `.status(jobId)` | On-demand analysis |
| `cg.watchlist.list()` / `.add(items)` / `.remove(addr)` / `.clear()` | Protected addresses |
| `cg.webhook.get()` / `.configure(req)` / `.disable()` / `.deliveries()` / `.resume()` / `.redeliver(id)` | Signed webhooks |
| `cg.rotateKey(opts)` / `cg.testAlert()` | Key rotation, synthetic test alerts |

---

## Error handling

```ts
import {
  ChainGuardAuthError,
  ChainGuardRateLimitError,
  ChainGuardApiError,
  ChainGuardNetworkError,
} from "@alphaprimer_research/chainguard";

try {
  await cg.incidents.list();
} catch (err) {
  if (err instanceof ChainGuardRateLimitError) {
    console.warn(`rate limited; retry after ${err.retryAfterSec}s`);
  } else if (err instanceof ChainGuardAuthError) {
    console.error("check your API key");
  }
}
```

---

## Configuration

```ts
const cg = new ChainGuard({
  apiKey: "cg_live_...",
  baseUrl: "https://chainguard.alphaprimer.com", // default
  timeoutMs: 30_000,                              // default
  // fetch: customFetch,                          // optional
  // WebSocketImpl: ws,                           // optional (Node 18-20)
});
```

---

## Examples

See [`examples/`](./examples) for runnable scripts:

- `exploit-monitor.ts` — stream verified exploits in real time
- `incidents-report.ts` — historical queries, statistics, address reputation

---

## License

MIT © AlphaPrimer Research LLC
