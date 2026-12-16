import type { PieceColor } from '../types/chess';
import type { AnalyzedMove, MoveClassification, PlayerSummary } from '../types/review';

/**
 * Converts Win% drop on a single move into a [0, 100] accuracy score.
 */
export function computeMoveAccuracy(deltaWin: number): number {
  if (deltaWin <= 0.1) return 100;
  const raw = 103.1668 * Math.exp(-0.04354 * deltaWin) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}

function emptyCounts(): Record<MoveClassification, number> {
  return {
    book: 0,
    forced: 0,
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
}

/**
 * Aggregates player accuracy using a blend of arithmetic and harmonic mean
 * so catastrophic blunders carry appropriate weight.
 */
export function computePlayerSummary(moves: AnalyzedMove[], color: PieceColor): PlayerSummary {
  const playerMoves = moves.filter((m) => m.color === color);
  const counts = emptyCounts();

  for (const m of playerMoves) {
    counts[m.classification]++;
  }

  const scoredMoves = playerMoves.filter((m) => m.classification !== 'book');
  const pool = scoredMoves.length > 0 ? scoredMoves : playerMoves;

  if (pool.length === 0) {
    return { color, accuracy: 0, counts };
  }

  const arithmeticMean = pool.reduce((sum, m) => sum + m.accuracy, 0) / pool.length;

  // Guard denominator with a floor of 5 so 0% moves don't divide by zero
  const harmonicMean =
    pool.length / pool.reduce((sum, m) => sum + 1 / Math.max(5, m.accuracy), 0);

  const blended = 0.65 * arithmeticMean + 0.35 * harmonicMean;

  return {
    color,
    accuracy: Math.round(blended * 10) / 10,
    counts,
  };
}
