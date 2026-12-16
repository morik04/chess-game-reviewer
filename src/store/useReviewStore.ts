import { create } from 'zustand';
import { Chess } from 'chess.js';
import type { ParsedGame, ParsedMove, PieceType } from '../types/chess';
import type { EngineStatus, NormalizedScore, PositionEvaluation } from '../types/engine';
import {
  DEPTH_PRESETS,
  type AnalysisDepthPreset,
  type AnalyzedMove,
  type GameReviewSummary,
} from '../types/review';
import { parsePgnGame } from '../chess/pgnParser';
import { StockfishWorkerAdapter, sharedStockfishEngine } from '../engine/stockfishWorkerAdapter';
import { runGameAnalysis } from '../engine/analysisOrchestrator';
import { createParsedMove, evaluateSingleMove } from '../engine/moveEvaluator';
import { SAMPLE_GAMES } from '../chess/sampleGames';

export type BoardTheme = 'classic' | 'slate' | 'wood';

export interface PreviewLineState {
  baseFen: string;
  uciMoves: string[];
  sanMoves: string[];
  step: number;
  label: string;
}

export interface ExplorationMoveNode {
  id: number;
  parsed: ParsedMove;
  analyzed: AnalyzedMove | null;
  liveScore?: NormalizedScore;
  liveDepth?: number;
  isEvaluating: boolean;
  evalBeforeCached?: PositionEvaluation;
  evalAfterCached?: PositionEvaluation;
}

export interface ExplorationState {
  /** Game ply where the user branched off */
  anchorPly: number;
  /** Starting FEN where the custom line began */
  anchorFen: string;
  /** Cached engine evaluation of anchorFen, if known */
  anchorEval: PositionEvaluation | null;
  /** Sequence of user-played moves from anchorFen */
  moves: ExplorationMoveNode[];
  /** Current position in the custom line: 0 = anchorFen, k = after moves[k - 1] */
  step: number;
}

interface ReviewState {
  game: ParsedGame | null;
  analyzedMoves: AnalyzedMove[];
  initialEval: PositionEvaluation | null;
  summary: GameReviewSummary | null;
  activePly: number;
  previewLine: PreviewLineState | null;
  exploration: ExplorationState | null;
  flipped: boolean;
  depthPreset: AnalysisDepthPreset;
  isAnalyzing: boolean;
  progress: { completed: number; total: number; depth?: number; nps?: number } | null;
  engineStatus: EngineStatus;
  error: string | null;
  showBestArrow: boolean;
  showPlayedArrow: boolean;
  showRefutationArrow: boolean;
  soundEnabled: boolean;
  boardTheme: BoardTheme;
  isImportOpen: boolean;

  loadPgn: (rawPgn: string) => void;
  startAnalysis: () => Promise<void>;
  cancelAnalysis: () => void;
  setActivePly: (ply: number) => void;
  stepMove: (delta: number) => void;
  playUserMove: (from: string, to: string, promotion?: PieceType) => boolean;
  stepExploration: (delta: number) => void;
  setExplorationStep: (step: number) => void;
  undoExplorationMove: () => void;
  exitExploration: () => void;
  toggleFlip: () => void;
  setDepthPreset: (preset: AnalysisDepthPreset, reanalyze?: boolean) => void;
  setShowBestArrow: (v: boolean) => void;
  setShowPlayedArrow: (v: boolean) => void;
  setShowRefutationArrow: (v: boolean) => void;
  setSoundEnabled: (v: boolean) => void;
  setBoardTheme: (theme: BoardTheme) => void;
  setImportOpen: (open: boolean) => void;
  startPreviewLine: (preview: PreviewLineState) => void;
  stepPreviewLine: (delta: number) => void;
  stopPreviewLine: () => void;
  clearError: () => void;
}

let activeAbortController: AbortController | null = null;
let analysisRunId = 0;

let explorationEngine: StockfishWorkerAdapter | null = null;
let activeExplorationEngine: StockfishWorkerAdapter | null = null;
let explorationAbortController: AbortController | null = null;
let explorationRunId = 0;
let explorationNodeSeq = 0;

function getDedicatedExplorationEngine(): StockfishWorkerAdapter {
  if (!explorationEngine) {
    explorationEngine = new StockfishWorkerAdapter();
  }
  return explorationEngine;
}

function cancelPendingExplorationEval(isGameAnalyzing: boolean): void {
  explorationRunId++;
  if (explorationAbortController) {
    explorationAbortController.abort();
    explorationAbortController = null;
  }
  if (activeExplorationEngine) {
    // Never stop the shared engine while full-game analysis owns it
    if (activeExplorationEngine !== sharedStockfishEngine || !isGameAnalyzing) {
      activeExplorationEngine.stop();
    }
    activeExplorationEngine = null;
  }
}

function getPreviewLineFen(preview: PreviewLineState): string {
  const chess = new Chess(preview.baseFen);
  for (let i = 0; i < preview.step; i++) {
    const uci = preview.uciMoves[i];
    if (!uci || uci.length < 4) break;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    try {
      const moved = chess.move({ from, to, promotion });
      if (!moved) break;
    } catch {
      break;
    }
  }
  return chess.fen();
}

function reconstructEvalAtPly(
  ply: number,
  initialEval: PositionEvaluation | null,
  analyzedMoves: AnalyzedMove[]
): PositionEvaluation | null {
  if (ply === 0) {
    return initialEval;
  }
  const analyzed = analyzedMoves.find((m) => m.ply === ply);
  if (!analyzed || analyzed.linesAfter.length === 0) {
    return null;
  }
  return {
    fen: analyzed.fenAfter,
    depth: analyzed.linesAfter[0]?.depth ?? 0,
    bestMove: analyzed.linesAfter[0]?.pv[0] ?? '',
    lines: analyzed.linesAfter,
    score: analyzed.evalAfter,
  };
}

const initialGame = parsePgnGame(SAMPLE_GAMES[0].pgn);

export const useReviewStore = create<ReviewState>((set, get) => ({
  game: initialGame,
  analyzedMoves: [],
  initialEval: null,
  summary: null,
  activePly: 0,
  previewLine: null,
  exploration: null,
  flipped: false,
  depthPreset: 'fast',
  isAnalyzing: false,
  progress: null,
  engineStatus: sharedStockfishEngine.getStatus(),
  error: null,
  showBestArrow: true,
  showPlayedArrow: true,
  showRefutationArrow: false,
  soundEnabled: true,
  boardTheme: 'classic',
  isImportOpen: false,

  loadPgn: (rawPgn: string) => {
    cancelPendingExplorationEval(get().isAnalyzing);
    get().cancelAnalysis();
    try {
      const parsed = parsePgnGame(rawPgn);
      set({
        game: parsed,
        analyzedMoves: [],
        initialEval: null,
        summary: null,
        activePly: 0,
        previewLine: null,
        exploration: null,
        error: null,
        progress: null,
        isImportOpen: false,
      });
      void get().startAnalysis();
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to parse PGN.',
      });
    }
  },

  startAnalysis: async () => {
    const { game, depthPreset } = get();
    if (!game) return;

    cancelPendingExplorationEval(get().isAnalyzing);

    if (activeAbortController) {
      activeAbortController.abort();
      sharedStockfishEngine.stop();
    }

    const controller = new AbortController();
    activeAbortController = controller;
    const runId = ++analysisRunId;
    const depth = DEPTH_PRESETS[depthPreset].depth;

    set({
      isAnalyzing: true,
      error: null,
      analyzedMoves: [],
      summary: null,
      initialEval: null,
      exploration: null,
      previewLine: null,
      progress: { completed: 0, total: game.moves.length + 1 },
    });

    try {
      const status = await sharedStockfishEngine.init();
      if (runId !== analysisRunId || controller.signal.aborted) return;
      set({ engineStatus: status });

      const result = await runGameAnalysis({
        game,
        engine: sharedStockfishEngine,
        depth,
        signal: controller.signal,
        onProgress: (evt) => {
          if (runId !== analysisRunId || controller.signal.aborted) return;
          set((state) => ({
            analyzedMoves: evt.analyzedMoves,
            summary: evt.summary,
            initialEval: evt.initialEval ?? state.initialEval,
            progress: {
              completed: evt.completedPositions,
              total: evt.totalPositions,
              depth: evt.currentDepth,
              nps: evt.nps,
            },
          }));
        },
      });

      if (runId !== analysisRunId || controller.signal.aborted) return;

      set({
        analyzedMoves: result.analyzedMoves,
        summary: result.summary,
        initialEval: result.initialEval,
        isAnalyzing: false,
        progress: null,
      });
    } catch (err) {
      if (runId !== analysisRunId) return;
      const message = err instanceof Error ? err.message : String(err);
      if (controller.signal.aborted || message.includes('cancelled')) {
        set({ isAnalyzing: false, progress: null });
        return;
      }
      set({
        isAnalyzing: false,
        progress: null,
        error: message,
        engineStatus: sharedStockfishEngine.getStatus(),
      });
    }
  },

  cancelAnalysis: () => {
    analysisRunId++;
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    sharedStockfishEngine.stop();
    set({ isAnalyzing: false, progress: null });
  },

  setActivePly: (ply: number) => {
    const { game, isAnalyzing } = get();
    if (!game) return;
    cancelPendingExplorationEval(isAnalyzing);
    const clamped = Math.max(0, Math.min(game.moves.length, ply));
    set({ activePly: clamped, previewLine: null, exploration: null });
  },

  stepMove: (delta: number) => {
    const { activePly, previewLine, exploration } = get();
    if (previewLine) {
      get().stepPreviewLine(delta);
      return;
    }
    if (exploration) {
      get().stepExploration(delta);
      return;
    }
    get().setActivePly(activePly + delta);
  },

  playUserMove: (from: string, to: string, promotion?: PieceType) => {
    const state = get();
    const { game, activePly, analyzedMoves, initialEval, previewLine, exploration, depthPreset, isAnalyzing } = state;

    let currentFen: string;
    let baseAnchorPly = activePly;
    let baseAnchorFen: string;
    let baseAnchorEval: PositionEvaluation | null = null;
    let existingPrefix: ExplorationMoveNode[] = [];
    let knownEvalBefore: PositionEvaluation | null = null;
    let inOpeningBookPhase = false;
    let plyForMove = activePly + 1;

    if (previewLine) {
      currentFen = getPreviewLineFen(previewLine);
      baseAnchorFen = currentFen;
      baseAnchorEval = null;
      existingPrefix = [];
      knownEvalBefore = null;
      inOpeningBookPhase = false;
      plyForMove = activePly + previewLine.step + 1;
    } else if (exploration) {
      const k = exploration.step;
      currentFen = k === 0 ? exploration.anchorFen : exploration.moves[k - 1].parsed.fenAfter;
      baseAnchorPly = exploration.anchorPly;
      baseAnchorFen = exploration.anchorFen;
      baseAnchorEval = exploration.anchorEval;
      existingPrefix = exploration.moves.slice(0, k);
      knownEvalBefore =
        k === 0
          ? exploration.anchorEval
          : exploration.moves[k - 1].evalAfterCached ?? null;
      if (k === 0) {
        inOpeningBookPhase =
          baseAnchorPly === 0 ||
          analyzedMoves.find((m) => m.ply === baseAnchorPly)?.classification === 'book';
      } else {
        inOpeningBookPhase = exploration.moves[k - 1].analyzed?.classification === 'book';
      }
      plyForMove = baseAnchorPly + k + 1;
    } else {
      const defaultFen = game?.initialFen ?? new Chess().fen();
      currentFen =
        game && activePly > 0
          ? game.moves[activePly - 1]?.fenAfter ?? defaultFen
          : defaultFen;
      baseAnchorFen = currentFen;
      baseAnchorEval = reconstructEvalAtPly(activePly, initialEval, analyzedMoves);
      knownEvalBefore = baseAnchorEval;
      inOpeningBookPhase =
        activePly === 0 ||
        analyzedMoves.find((m) => m.ply === activePly)?.classification === 'book';
      plyForMove = activePly + 1;
    }

    const parsed = createParsedMove(currentFen, from, to, plyForMove, promotion);
    if (!parsed) {
      return false;
    }

    // If not exploring and the user played the exact next main-game move (already analyzed), simply step into it
    if (
      !previewLine &&
      !exploration &&
      game &&
      game.moves[activePly]?.uci === parsed.uci &&
      analyzedMoves.some((m) => m.ply === activePly + 1)
    ) {
      set({ activePly: activePly + 1 });
      return true;
    }

    // Cancel any previous in-flight exploration evaluation
    cancelPendingExplorationEval(isAnalyzing);

    const nodeId = ++explorationNodeSeq;
    const newNode: ExplorationMoveNode = {
      id: nodeId,
      parsed,
      analyzed: null,
      liveScore: knownEvalBefore?.score,
      isEvaluating: true,
      evalBeforeCached: knownEvalBefore ?? undefined,
    };

    const nextMoves = [...existingPrefix, newNode];
    const nextStep = nextMoves.length;

    set({
      previewLine: null,
      exploration: {
        anchorPly: baseAnchorPly,
        anchorFen: baseAnchorFen,
        anchorEval: baseAnchorEval,
        moves: nextMoves,
        step: nextStep,
      },
    });

    const controller = new AbortController();
    explorationAbortController = controller;
    const runId = ++explorationRunId;
    const engine = isAnalyzing ? getDedicatedExplorationEngine() : sharedStockfishEngine;
    activeExplorationEngine = engine;
    // Use snappy depth (capped at 14 for deep preset, or current preset depth) so interactive moves respond fast
    const evalDepth = Math.min(DEPTH_PRESETS[depthPreset].depth, 15);

    void evaluateSingleMove({
      move: parsed,
      engine,
      depth: evalDepth,
      evalBefore: knownEvalBefore,
      inOpeningBookPhase,
      signal: controller.signal,
      onLiveScore: (score, depth) => {
        if (runId !== explorationRunId || controller.signal.aborted) return;
        set((s) => {
          if (!s.exploration) return s;
          const idx = s.exploration.moves.findIndex((m) => m.id === nodeId);
          if (idx === -1) return s;
          const updated = [...s.exploration.moves];
          updated[idx] = { ...updated[idx], liveScore: score, liveDepth: depth };
          return {
            exploration: {
              ...s.exploration,
              moves: updated,
            },
          };
        });
      },
    })
      .then((res) => {
        if (runId !== explorationRunId || controller.signal.aborted) return;
        if (activeExplorationEngine === engine) {
          activeExplorationEngine = null;
        }
        set((s) => {
          if (!s.exploration) return s;
          const idx = s.exploration.moves.findIndex((m) => m.id === nodeId);
          if (idx === -1) return s;
          const updated = [...s.exploration.moves];
          updated[idx] = {
            ...updated[idx],
            analyzed: res.analyzedMove,
            liveScore: res.evalAfter.score,
            isEvaluating: false,
            evalBeforeCached: res.evalBefore,
            evalAfterCached: res.evalAfter,
          };
          // Cache anchorEval if this was the first move from anchorFen
          const nextAnchorEval = idx === 0 && !s.exploration.anchorEval ? res.evalBefore : s.exploration.anchorEval;
          return {
            exploration: {
              ...s.exploration,
              anchorEval: nextAnchorEval,
              moves: updated,
            },
          };
        });
      })
      .catch((err) => {
        if (runId !== explorationRunId || controller.signal.aborted) return;
        if (activeExplorationEngine === engine) {
          activeExplorationEngine = null;
        }
        const message = err instanceof Error ? err.message : String(err);
        set((s) => {
          if (!s.exploration) return s;
          const idx = s.exploration.moves.findIndex((m) => m.id === nodeId);
          if (idx === -1) return s;
          const updated = [...s.exploration.moves];
          updated[idx] = { ...updated[idx], isEvaluating: false };
          return {
            exploration: {
              ...s.exploration,
              moves: updated,
            },
            error: message.includes('cancelled') ? s.error : message,
          };
        });
      });

    return true;
  },

  stepExploration: (delta: number) => {
    const { exploration, activePly } = get();
    if (!exploration) return;
    if (delta < 0 && exploration.step === 0) {
      get().exitExploration();
      get().setActivePly(activePly + delta);
      return;
    }
    const nextStep = Math.max(0, Math.min(exploration.moves.length, exploration.step + delta));
    set({
      exploration: {
        ...exploration,
        step: nextStep,
      },
    });
  },

  setExplorationStep: (step: number) => {
    const { exploration } = get();
    if (!exploration) return;
    const clamped = Math.max(0, Math.min(exploration.moves.length, step));
    set({
      exploration: {
        ...exploration,
        step: clamped,
      },
    });
  },

  undoExplorationMove: () => {
    const { exploration, isAnalyzing } = get();
    if (!exploration) return;
    cancelPendingExplorationEval(isAnalyzing);
    if (exploration.step <= 1) {
      set({ exploration: null, previewLine: null });
      return;
    }
    const nextMoves = exploration.moves.slice(0, exploration.step - 1);
    set({
      exploration: {
        ...exploration,
        moves: nextMoves,
        step: nextMoves.length,
      },
    });
  },

  exitExploration: () => {
    cancelPendingExplorationEval(get().isAnalyzing);
    set({ exploration: null, previewLine: null });
  },

  toggleFlip: () => set((s) => ({ flipped: !s.flipped })),

  setDepthPreset: (preset, reanalyze = false) => {
    set({ depthPreset: preset });
    if (reanalyze && get().game) {
      void get().startAnalysis();
    }
  },

  setShowBestArrow: (v) => set({ showBestArrow: v }),

  setShowPlayedArrow: (v) => set({ showPlayedArrow: v }),

  setShowRefutationArrow: (v) => set({ showRefutationArrow: v }),

  setSoundEnabled: (v) => set({ soundEnabled: v }),

  setBoardTheme: (theme) => set({ boardTheme: theme }),

  setImportOpen: (open) => set({ isImportOpen: open }),

  startPreviewLine: (preview) => set({ previewLine: preview }),

  stepPreviewLine: (delta) =>
    set((s) => {
      if (!s.previewLine) return s;
      const nextStep = Math.max(0, Math.min(s.previewLine.uciMoves.length, s.previewLine.step + delta));
      return { previewLine: { ...s.previewLine, step: nextStep } };
    }),

  stopPreviewLine: () => set({ previewLine: null }),

  clearError: () => set({ error: null }),
}));
