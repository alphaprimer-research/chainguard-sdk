/**
 * AlphaPrimer ChainGuard — WebSocket stream client with automatic
 * reconnection and gap-free sequence replay.
 */
import type { AttackEvent } from "./types.js";

/** Available real-time streams. */
export type StreamName = "confirmed" | "attacks" | "pre_attack" | "liquidations";

export interface StreamOptions {
  /** Full WebSocket base URL, e.g. wss://chainguard.alphaprimer.com */
  wsBaseUrl: string;
  /** Full-tier API key (cg_live_...). */
  apiKey: string;
  /** Which stream to subscribe to. */
  stream: StreamName;
  /** Enable automatic reconnect on disconnect (default true). */
  reconnect?: boolean;
  /** Maximum reconnect backoff in ms (default 30000). */
  maxReconnectDelayMs?: number;
  /** Resume from this sequence number on (re)connect. */
  sinceSeq?: number;
  /** WebSocket implementation to use (defaults to the global WebSocket). */
  WebSocketImpl?: typeof WebSocket;
}

/** Events emitted by a {@link ChainGuardStream}. */
export interface StreamEvents {
  open: () => void;
  close: (info: { code: number; reason: string; willReconnect: boolean }) => void;
  reconnect: (info: { attempt: number; delayMs: number }) => void;
  error: (err: unknown) => void;
  /** Every parsed message from the stream. */
  message: (msg: Record<string, unknown>) => void;
  /** Convenience: only incident/attack events. */
  incident: (event: AttackEvent) => void;
}

type Handler<K extends keyof StreamEvents> = StreamEvents[K];

export class ChainGuardStream {
  private readonly opts: Required<Omit<StreamOptions, "sinceSeq" | "WebSocketImpl">> & {
    sinceSeq?: number;
    WebSocketImpl?: typeof WebSocket;
  };
  private ws: WebSocket | null = null;
  private listeners: { [K in keyof StreamEvents]: Set<Handler<K>> } = {
    open: new Set(),
    close: new Set(),
    reconnect: new Set(),
    error: new Set(),
    message: new Set(),
    incident: new Set(),
  };
  private closedByUser = false;
  private attempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private lastSeq: number | null;
  private authed = false;

  constructor(opts: StreamOptions) {
    this.opts = {
      wsBaseUrl: opts.wsBaseUrl.replace(/\/+$/, ""),
      apiKey: opts.apiKey,
      stream: opts.stream,
      reconnect: opts.reconnect ?? true,
      maxReconnectDelayMs: opts.maxReconnectDelayMs ?? 30_000,
      sinceSeq: opts.sinceSeq,
      WebSocketImpl: opts.WebSocketImpl,
    };
    this.lastSeq = opts.sinceSeq ?? null;
    this.connect();
  }

  /** Register an event handler. */
  on<K extends keyof StreamEvents>(event: K, handler: Handler<K>): this {
    this.listeners[event].add(handler);
    return this;
  }

  /** Remove an event handler. */
  off<K extends keyof StreamEvents>(event: K, handler: Handler<K>): this {
    this.listeners[event].delete(handler);
    return this;
  }

  /** The most recently observed sequence number. */
  get lastSequence(): number | null {
    return this.lastSeq;
  }

  /** Permanently close the stream (no further reconnects). */
  close(): void {
    this.closedByUser = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close(1000, "client closed");
  }

  private emit<K extends keyof StreamEvents>(event: K, ...args: Parameters<Handler<K>>): void {
    for (const fn of this.listeners[event]) {
      try {
        (fn as (...a: Parameters<Handler<K>>) => void)(...args);
      } catch (err) {
        this.emit("error", err);
      }
    }
  }

  private buildUrl(): string {
    const qs = new URLSearchParams({ api_key: this.opts.apiKey });
    if (this.lastSeq !== null) qs.set("since_seq", String(this.lastSeq));
    return `${this.opts.wsBaseUrl}/ws/${this.opts.stream}?${qs.toString()}`;
  }

  private connect(): void {
    const WS = this.opts.WebSocketImpl ?? (globalThis as { WebSocket?: typeof WebSocket }).WebSocket;
    if (!WS) {
      this.emit("error", new Error("No WebSocket implementation available. Pass WebSocketImpl or run on Node 22+ / a browser."));
      return;
    }
    this.authed = false;
    let socket: WebSocket;
    try {
      socket = new WS(this.buildUrl());
    } catch (err) {
      this.emit("error", err);
      this.scheduleReconnect();
      return;
    }
    this.ws = socket;

    socket.onopen = () => {
      this.attempt = 0;
      this.emit("open");
    };
    socket.onmessage = (ev: MessageEvent) => this.handleMessage(ev.data);
    socket.onerror = (ev: Event) => this.emit("error", ev);
    socket.onclose = (ev: CloseEvent) => {
      const willReconnect = this.opts.reconnect && !this.closedByUser;
      this.emit("close", { code: ev.code, reason: ev.reason, willReconnect });
      if (willReconnect) this.scheduleReconnect();
    };
  }

  private handleMessage(data: unknown): void {
    let text: string;
    if (typeof data === "string") text = data;
    else if (data instanceof ArrayBuffer) text = new TextDecoder().decode(data);
    else if (typeof Buffer !== "undefined" && Buffer.isBuffer?.(data)) text = data.toString("utf8");
    else if (Array.isArray(data)) text = Buffer.concat(data as Buffer[]).toString("utf8");
    else text = String(data);

    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return;
    }

    if (typeof msg.seq === "number") this.lastSeq = msg.seq;

    if (msg.type === "welcome" && !this.authed && this.opts.apiKey) {
      this.authed = true;
    }

    this.emit("message", msg);

    if (msg.type === "incident" && msg.data && typeof msg.data === "object") {
      this.emit("incident", msg.data as AttackEvent);
    }
  }

  private scheduleReconnect(): void {
    if (this.closedByUser || !this.opts.reconnect) return;
    this.attempt += 1;
    const base = Math.min(this.opts.maxReconnectDelayMs, 500 * 2 ** (this.attempt - 1));
    const delayMs = Math.floor(base / 2 + Math.random() * (base / 2));
    this.emit("reconnect", { attempt: this.attempt, delayMs });
    this.reconnectTimer = setTimeout(() => this.connect(), delayMs);
  }
}
