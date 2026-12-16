import { create } from 'zustand';
import type { ParsedGame } from '../types/chess';
import type { EngineStatus, PositionEvaluation } from '../types/engine';
import {
  DEPTH_PRESETS,
  type AnalysisDepthPreset,
  type AnalyzedMove,
  type GameReviewSummary,
} from '../types/review';
import { parsePgnGame } from '../chess/pgnParser';
import { sharedStockfishEngine } from '../engine/stockfishWorkerAdapter';
import { runGameAnalysis } from '../engine/analysisOrchestrator';
import { SAMPLE_GAMES } from '../chess/sampleGames';

export type BoardTheme = 'classic' | 'slate' | 'wood';

export interface PreviewLineState {
  baseFen: string;
  uciMoves: string[];
  sanMoves: string[];
  step: number;
  label: string;
}

interface ReviewState {
  game: ParsedGame | null;
  analyzedMoves: AnalyzedMove[];
  initialEval: PositionEvaluation | null;
  summary: GameReviewSummary | null;
  activePly: number;
  previewLine: PreviewLineState | null;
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

const initialGame = parsePgnGame(SAMPLE_GAMES[0].pgn);

export const useReviewStore = create<ReviewState>((set, get) => ({
  game: initialGame,
  analyzedMoves: [],
  initialEval: null,
  summary: null,
  activePly: 0,
  previewLine: null,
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

    // Cancel any existing run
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
          set({
            analyzedMoves: evt.analyzedMoves,
            summary: evt.summary,
            progress: {
              completed: evt.completedPositions,
              total: evt.totalPositions,
              depth: evt.currentDepth,
              nps: evt.nps,
            },
          });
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
    const game = get().game;
    if (!game) return;
    const clamped = Math.max(0, Math.min(game.moves.length, ply));
    set({ activePly: clamped, previewLine: null });
  },

  stepMove: (delta: number) => {
    const { activePly, previewLine } = get();
    if (previewLine) {
      get().stepPreviewLine(delta);
      return;
    }
    get().setActivePly(activePly + delta);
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
