/** Evaluation normalized to White's perspective (positive = good for White). */
export interface NormalizedScore {
  type: 'cp' | 'mate';
  /** Centipawns (e.g. +145 = +1.45) or mate-in-N moves (positive = White mates, negative = Black mates). */
  value: number;
}

export interface PvLine {
  multipv: number;
  depth: number;
  score: NormalizedScore;
  /** Sequence of UCI moves (e.g., ['e2e4', 'e7e5', ...]) */
  pv: string[];
  nodes?: number;
  nps?: number;
}

export interface PositionEvaluation {
  fen: string;
  depth: number;
  bestMove: string;
  lines: PvLine[];
  /** Primary score from PV #1 (normalized to White's perspective) */
  score: NormalizedScore;
}

export interface AnalyzeOptions {
  depth: number;
  multiPv?: number;
  onProgress?: (line: PvLine) => void;
}

export interface EngineStatus {
  ready: boolean;
  variant: 'multi-threaded' | 'single-threaded' | 'uninitialized';
  engineName?: string;
  error?: string;
}

export interface EngineAdapter {
  init(): Promise<EngineStatus>;
  analyzePosition(fen: string, options: AnalyzeOptions): Promise<PositionEvaluation>;
  stop(): void;
  terminate(): void;
  getStatus(): EngineStatus;
}
