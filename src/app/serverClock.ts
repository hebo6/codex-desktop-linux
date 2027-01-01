export interface ClockSources {
  readonly nowMono: () => number;
  readonly nowWall: () => number;
}

const DEFAULT_SOURCES: ClockSources = {
  nowMono: () =>
    typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now(),
  nowWall: () => Date.now(),
};

const REANCHOR_DRIFT_MS = 5_000;
const SEC_REANCHOR_DRIFT_MS = 2_000;
const SMOOTH_ALPHA = 0.25;

interface ClockAnchor {
  readonly serverMs: number;
  readonly monoMs: number;
  readonly precision: "ms" | "sec";
}

/**
 * 轻量服务端-客户端时钟同步器。
 * 收到服务端时间戳后以本地单调时钟增量推进，消除跨机 NTP 偏移与墙钟跳变影响。
 */
export class ServerClock {
  private readonly sources: ClockSources;
  private anchor: ClockAnchor | null = null;
  private lastNowMs: number | null = null;

  constructor(sources: Partial<ClockSources> = {}) {
    this.sources = {
      nowMono: sources.nowMono ?? DEFAULT_SOURCES.nowMono,
      nowWall: sources.nowWall ?? DEFAULT_SOURCES.nowWall,
    };
  }

  observeMs(serverMs: number): void {
    if (!Number.isFinite(serverMs) || serverMs < 0) return;
    const monoMs = this.sources.nowMono();
    if (this.anchor === null || this.anchor.precision === "sec") {
      const resetMonotonic =
        this.lastNowMs !== null &&
        Math.abs(serverMs - this.lastNowMs) > REANCHOR_DRIFT_MS;
      this.anchor = { serverMs, monoMs, precision: "ms" };
      this.lastNowMs = resetMonotonic
        ? Math.round(serverMs)
        : Math.max(this.lastNowMs ?? Math.round(serverMs), Math.round(serverMs));
      return;
    }

    const estimated = this.anchor.serverMs + Math.max(0, monoMs - this.anchor.monoMs);
    const diff = serverMs - estimated;
    if (Math.abs(diff) > REANCHOR_DRIFT_MS) {
      this.anchor = { serverMs, monoMs, precision: "ms" };
      this.lastNowMs = Math.round(serverMs);
      return;
    }

    // 更靠前的服务端观测立即追平，轻微滞后则平滑校准，对外读数保持单调不减
    const adjusted = diff > 0 ? serverMs : estimated + diff * SMOOTH_ALPHA;
    this.anchor = { serverMs: adjusted, monoMs, precision: "ms" };
    this.lastNowMs = Math.max(this.lastNowMs ?? Math.round(adjusted), Math.round(adjusted));
  }

  observeSec(serverSec: number): void {
    if (!Number.isFinite(serverSec) || serverSec < 0) return;
    const serverMs = serverSec * 1_000;
    const monoMs = this.sources.nowMono();
    if (this.anchor === null) {
      this.anchor = { serverMs, monoMs, precision: "sec" };
      this.lastNowMs = Math.round(serverMs);
      return;
    }

    const estimated = this.anchor.serverMs + Math.max(0, monoMs - this.anchor.monoMs);
    const diff = serverMs - estimated;
    if (this.anchor.precision === "ms" && Math.abs(diff) <= SEC_REANCHOR_DRIFT_MS) {
      return;
    }
    if (Math.abs(diff) > REANCHOR_DRIFT_MS) {
      this.anchor = { serverMs, monoMs, precision: "sec" };
      this.lastNowMs = Math.round(serverMs);
      return;
    }
    if (diff > 0) {
      this.anchor = { serverMs, monoMs, precision: "sec" };
      this.lastNowMs = Math.max(this.lastNowMs ?? Math.round(serverMs), Math.round(serverMs));
    }
  }

  now(): number {
    if (this.anchor === null) {
      return this.sources.nowWall();
    }
    const monoMs = this.sources.nowMono();
    const raw = Math.round(this.anchor.serverMs + Math.max(0, monoMs - this.anchor.monoMs));
    const next = this.lastNowMs === null ? raw : Math.max(this.lastNowMs, raw);
    this.lastNowMs = next;
    return next;
  }

  reset(): void {
    this.anchor = null;
    this.lastNowMs = null;
  }
}

export const defaultServerClock = new ServerClock();
