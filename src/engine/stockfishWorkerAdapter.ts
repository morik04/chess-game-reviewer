import type {
  AnalyzeOptions,
  EngineAdapter,
  EngineStatus,
  PositionEvaluation,
  PvLine,
} from '../types/engine';
import { getSideToMoveFromFen, parseUciBestMove, parseUciInfoLine } from './uciParser';

interface StockfishManifest {
  multi?: string;
  single?: string;
}

interface PendingSearch {
  fen: string;
  sideToMove: 'w' | 'b';
  linesByMultiPv: Map<number, PvLine>;
  maxDepth: number;
  onProgress?: (line: PvLine) => void;
  resolve: (result: PositionEvaluation) => void;
  reject: (err: Error) => void;
}

/**
 * Browser Web Worker adapter for prebuilt Stockfish WASM (nmrugg/stockfish.js).
 * Automatically uses multi-threaded Lite NNUE when Cross-Origin Isolation is available,
 * falling back seamlessly to single-threaded Lite NNUE otherwise.
 */
export class StockfishWorkerAdapter implements EngineAdapter {
  private worker: Worker | null = null;
  private status: EngineStatus = { ready: false, variant: 'uninitialized' };
  private initPromise: Promise<EngineStatus> | null = null;
  private currentSearch: PendingSearch | null = null;
  private waitToken: { token: string; resolve: () => void; reject: (e: Error) => void } | null = null;
  private cache = new Map<string, PositionEvaluation>();
  private currentMultiPv = 2;

  getStatus(): EngineStatus {
    return this.status;
  }

  private getCacheKey(fen: string, depth: number, multiPv: number): string {
    const coreFen = fen.split(' ').slice(0, 4).join(' ');
    return `${coreFen}|d${depth}|mpv${multiPv}`;
  }

  async init(): Promise<EngineStatus> {
    if (this.status.ready && this.worker) {
      return this.status;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this.bootstrapWorker();
    try {
      return await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  private async bootstrapWorker(): Promise<EngineStatus> {
    const baseUrl = import.meta.env.BASE_URL || '/';
    let manifest: StockfishManifest = {};
    try {
      const res = await fetch(`${baseUrl}stockfish/manifest.json`);
      if (res.ok) {
        manifest = (await res.json()) as StockfishManifest;
      }
    } catch {
      // Fallback handled below
    }

    const canUseMultiThread =
      typeof window !== 'undefined' &&
      window.crossOriginIsolated === true &&
      typeof SharedArrayBuffer !== 'undefined' &&
      Boolean(manifest.multi);

    const candidates: Array<{ url: string; variant: 'multi-threaded' | 'single-threaded' }> = [];
    if (canUseMultiThread && manifest.multi) {
      candidates.push({ url: `${baseUrl}stockfish/${manifest.multi}`, variant: 'multi-threaded' });
    }
    if (manifest.single) {
      candidates.push({ url: `${baseUrl}stockfish/${manifest.single}`, variant: 'single-threaded' });
    }
    if (candidates.length === 0) {
      throw new Error(
        'Stockfish WASM assets not found in /stockfish/. Run `npm run copy-stockfish` to populate them.'
      );
    }

    let lastError: Error | null = null;

    for (const candidate of candidates) {
      try {
        await this.spawnAndHandshake(candidate.url, candidate.variant);
        return this.status;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        this.terminate();
      }
    }

    const msg = lastError?.message || 'Failed to initialize Stockfish Web Worker.';
    this.status = { ready: false, variant: 'uninitialized', error: msg };
    throw new Error(msg);
  }

  private async spawnAndHandshake(
    workerUrl: string,
    variant: 'multi-threaded' | 'single-threaded'
  ): Promise<void> {
    const worker = new Worker(workerUrl);
    this.worker = worker;

    let engineName = 'Stockfish WASM';

    worker.onmessage = (event: MessageEvent) => {
      const raw = typeof event.data === 'string' ? event.data : String(event.data ?? '');
      const lines = raw.split(/\r?\n/);

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;

        if (line.startsWith('id name ')) {
          engineName = line.slice('id name '.length).trim();
        }

        if (this.waitToken && line === this.waitToken.token) {
          const wt = this.waitToken;
          this.waitToken = null;
          wt.resolve();
          continue;
        }

        if (this.currentSearch) {
          if (line.startsWith('info ')) {
            const parsed = parseUciInfoLine(line, this.currentSearch.sideToMove);
            if (parsed) {
              this.currentSearch.linesByMultiPv.set(parsed.multipv, parsed);
              if (parsed.depth > this.currentSearch.maxDepth) {
                this.currentSearch.maxDepth = parsed.depth;
              }
              this.currentSearch.onProgress?.(parsed);
            }
          } else if (line.startsWith('bestmove ')) {
            const bm = parseUciBestMove(line);
            const search = this.currentSearch;
            this.currentSearch = null;

            const sortedLines = Array.from(search.linesByMultiPv.values()).sort(
              (a, b) => a.multipv - b.multipv
            );
            const topLine = sortedLines[0];
            const evaluation: PositionEvaluation = {
              fen: search.fen,
              depth: search.maxDepth,
              bestMove: bm?.bestMove && bm.bestMove !== '(none)' ? bm.bestMove : topLine?.pv[0] ?? '',
              lines: sortedLines,
              score: topLine?.score ?? { type: 'cp', value: 0 },
            };
            search.resolve(evaluation);
          }
        }
      }
    };

    worker.onerror = (event: ErrorEvent) => {
      const err = new Error(event.message || 'Stockfish Web Worker encountered an error.');
      if (this.waitToken) {
        const wt = this.waitToken;
        this.waitToken = null;
        wt.reject(err);
      }
      if (this.currentSearch) {
        const search = this.currentSearch;
        this.currentSearch = null;
        search.reject(err);
      }
    };

    await this.sendAndWait('uci', 'uciok', 20000);

    if (variant === 'multi-threaded') {
      const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2;
      const threads = Math.max(1, Math.min(4, Math.floor(cores / 2)));
      this.post(`setoption name Threads value ${threads}`);
    }
    this.post('setoption name Hash value 32');
    this.post(`setoption name MultiPV value ${this.currentMultiPv}`);
    await this.sendAndWait('isready', 'readyok', 20000);

    this.status = {
      ready: true,
      variant,
      engineName,
    };
  }

  private post(cmd: string): void {
    this.worker?.postMessage(cmd);
  }

  private sendAndWait(cmd: string, expectedToken: string, timeoutMs = 15000): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.waitToken?.token === expectedToken) {
          this.waitToken = null;
          reject(new Error(`Stockfish timed out waiting for "${expectedToken}"`));
        }
      }, timeoutMs);

      this.waitToken = {
        token: expectedToken,
        resolve: () => {
          clearTimeout(timer);
          resolve();
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      };

      this.post(cmd);
    });
  }

  async analyzePosition(fen: string, options: AnalyzeOptions): Promise<PositionEvaluation> {
    const multiPv = options.multiPv ?? 2;
    const cacheKey = this.getCacheKey(fen, options.depth, multiPv);
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return cached;
    }

    if (!this.worker || !this.status.ready) {
      await this.init();
    }

    // Cancel any in-flight search cleanly before starting a new one
    if (this.currentSearch) {
      this.stop();
    }

    if (multiPv !== this.currentMultiPv) {
      this.currentMultiPv = multiPv;
      this.post(`setoption name MultiPV value ${multiPv}`);
      await this.sendAndWait('isready', 'readyok', 10000);
    }

    const sideToMove = getSideToMoveFromFen(fen);

    const result = await new Promise<PositionEvaluation>((resolve, reject) => {
      this.currentSearch = {
        fen,
        sideToMove,
        linesByMultiPv: new Map<number, PvLine>(),
        maxDepth: 0,
        onProgress: options.onProgress,
        resolve,
        reject,
      };

      this.post(`position fen ${fen}`);
      this.post(`go depth ${options.depth}`);
    });

    this.cache.set(cacheKey, result);
    return result;
  }

  stop(): void {
    if (this.currentSearch) {
      const pending = this.currentSearch;
      this.currentSearch = null;
      this.post('stop');
      pending.reject(new Error('Analysis cancelled'));
    }
  }

  terminate(): void {
    if (this.currentSearch) {
      const pending = this.currentSearch;
      this.currentSearch = null;
      pending.reject(new Error('Engine terminated'));
    }
    if (this.waitToken) {
      const wt = this.waitToken;
      this.waitToken = null;
      wt.reject(new Error('Engine terminated'));
    }
    this.worker?.terminate();
    this.worker = null;
    this.status = { ready: false, variant: 'uninitialized' };
  }
}

export const sharedStockfishEngine = new StockfishWorkerAdapter();
