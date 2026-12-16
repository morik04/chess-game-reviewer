import type { ParsedMove, PieceColor } from './chess';
import type { NormalizedScore, PositionEvaluation } from './engine';

export type MoveClassification =
  | 'book'
  | 'forced'
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface ClassificationMeta {
  id: MoveClassification;
  label: string;
  symbol: string;
  color: string;
  bgClass: string;
  textClass: string;
  description: string;
}

export interface AnalyzedMove extends ParsedMove {
  classification: MoveClassification;
  /** Evaluation BEFORE this move (best engine evaluation from White's perspective) */
  evalBefore: NormalizedScore;
  /** Evaluation AFTER this move (from White's perspective) */
  evalAfter: NormalizedScore;
  /** Win probability [0..100] for the mover before playing (with best move) */
  winPctBefore: number;
  /** Win probability [0..100] for the mover after playing */
  winPctAfter: number;
  /** Win% drop caused by this move (>= 0) */
  deltaWin: number;
  /** Per-move accuracy [0..100] */
  accuracy: number;
  /** Best UCI move recommended before this ply */
  bestMoveUci: string;
  /** Best move in SAN notation */
  bestMoveSan: string;
  /** Full top engine PV lines from BEFORE this move */
  bestLinesBefore: PositionEvaluation['lines'];
  /** Full top engine PV lines AFTER this move (useful for refutation lines) */
  linesAfter: PositionEvaluation['lines'];
  /** Opening name if matched in ECO book */
  openingName?: string;
  /** Human-readable coaching text */
  coachNote: string;
}

export interface PlayerSummary {
  color: PieceColor;
  accuracy: number;
  counts: Record<MoveClassification, number>;
}

export interface GameReviewSummary {
  white: PlayerSummary;
  black: PlayerSummary;
  openingName?: string;
  openingEco?: string;
}

export interface ArrowSpec {
  from: string;
  to: string;
  color: string;
  opacity?: number;
  kind?: 'best' | 'played' | 'refutation' | 'user';
}

export type AnalysisDepthPreset = 'fast' | 'balanced' | 'deep';

export const DEPTH_PRESETS: Record<AnalysisDepthPreset, { label: string; depth: number; description: string }> = {
  fast: { label: 'Fast', depth: 12, description: 'Depth 12 (~5s)' },
  balanced: { label: 'Balanced', depth: 15, description: 'Depth 15 (~12s)' },
  deep: { label: 'Deep', depth: 18, description: 'Depth 18 (~30s)' },
};
