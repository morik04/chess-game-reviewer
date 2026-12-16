import type { PieceColor } from '../types/chess';
import type { NormalizedScore } from '../types/engine';

/**
 * Lichess-calibrated logistic curve converting centipawns (mover's perspective)
 * to Win Percentage in [0, 100].
 */
export function cpToWinPercent(cpMover: number): number {
  const clamped = Math.max(-2000, Math.min(2000, cpMover));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

/**
 * Converts a White-normalized score into Win Percentage [0, 100] from `perspective`'s point of view.
 */
export function scoreToWinPercent(score: NormalizedScore, perspective: PieceColor): number {
  const sign = perspective === 'w' ? 1 : -1;
  if (score.type === 'mate') {
    const signedMate = score.value * sign;
    if (signedMate > 0) return 100;
    if (signedMate < 0) return 0;
    // Mate value 0 means checkmate already on board; caller handles terminal states
    return 50;
  }
  return cpToWinPercent(score.value * sign);
}

/**
 * Maps a White-normalized score to a smooth [4, 96] percentage for the vertical Evaluation Bar
 * (or 0 / 100 for forced checkmate).
 */
export function scoreToEvalBarPercent(score: NormalizedScore): number {
  if (score.type === 'mate') {
    if (score.value > 0) return 100;
    if (score.value < 0) return 0;
    return 50;
  }
  const winWhite = cpToWinPercent(score.value);
  return Math.max(4, Math.min(96, winWhite));
}
