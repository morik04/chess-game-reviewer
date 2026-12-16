import { Chess, type Square } from 'chess.js';
import type { ParsedMove } from '../types/chess';
import type { NormalizedScore, PositionEvaluation } from '../types/engine';
import type { ClassificationMeta, MoveClassification } from '../types/review';
import { scoreToWinPercent } from './winProbability';
import { computeMoveAccuracy } from './accuracy';
import { lookupOpening } from '../chess/openingBook';
import { PIECE_VALUES } from '../chess/material';

export const CLASSIFICATION_META: Record<MoveClassification, ClassificationMeta> = {
  brilliant: {
    id: 'brilliant',
    label: 'Brilliant',
    symbol: '!!',
    color: '#1baca6',
    bgClass: 'bg-teal-500',
    textClass: 'text-teal-400',
    description: 'An exceptional tactical sacrifice that finds the best path.',
  },
  great: {
    id: 'great',
    label: 'Great Move',
    symbol: '!',
    color: '#5c8bb0',
    bgClass: 'bg-sky-500',
    textClass: 'text-sky-400',
    description: 'The only move that preserves or seizes a crucial advantage.',
  },
  best: {
    id: 'best',
    label: 'Best',
    symbol: '★',
    color: '#81b64c',
    bgClass: 'bg-lime-600',
    textClass: 'text-lime-400',
    description: 'The strongest move according to Stockfish.',
  },
  excellent: {
    id: 'excellent',
    label: 'Excellent',
    symbol: '✓',
    color: '#96bc4b',
    bgClass: 'bg-lime-500',
    textClass: 'text-lime-300',
    description: 'Nearly as strong as the engine top choice.',
  },
  good: {
    id: 'good',
    label: 'Good',
    symbol: '✓',
    color: '#96af8b',
    bgClass: 'bg-emerald-600/80',
    textClass: 'text-emerald-300',
    description: 'A solid move that keeps the position intact.',
  },
  book: {
    id: 'book',
    label: 'Book',
    symbol: '📖',
    color: '#a88865',
    bgClass: 'bg-amber-700',
    textClass: 'text-amber-400',
    description: 'Established opening theory.',
  },
  forced: {
    id: 'forced',
    label: 'Forced',
    symbol: '→',
    color: '#94a3b8',
    bgClass: 'bg-slate-500',
    textClass: 'text-slate-300',
    description: 'The only legal move in this position.',
  },
  inaccuracy: {
    id: 'inaccuracy',
    label: 'Inaccuracy',
    symbol: '?!',
    color: '#f7c631',
    bgClass: 'bg-yellow-500',
    textClass: 'text-yellow-400',
    description: 'A slight slip that gives the opponent easier play.',
  },
  mistake: {
    id: 'mistake',
    label: 'Mistake',
    symbol: '?',
    color: '#e58f2a',
    bgClass: 'bg-orange-500',
    textClass: 'text-orange-400',
    description: 'A noticeable error that meaningfully worsens the position.',
  },
  blunder: {
    id: 'blunder',
    label: 'Blunder',
    symbol: '??',
    color: '#ca3431',
    bgClass: 'bg-red-600',
    textClass: 'text-red-400',
    description: 'A decisive error that loses material or the game.',
  },
};

export interface ClassifyMoveInput {
  move: ParsedMove;
  evalBefore: PositionEvaluation;
  evalAfter: PositionEvaluation;
  inOpeningBookPhase: boolean;
}

export interface ClassifyMoveResult {
  classification: MoveClassification;
  winPctBefore: number;
  winPctAfter: number;
  deltaWin: number;
  accuracy: number;
  openingName?: string;
}

function isMateForMover(score: NormalizedScore, mover: 'w' | 'b'): boolean {
  if (score.type !== 'mate') return false;
  return mover === 'w' ? score.value > 0 : score.value < 0;
}

function isMateAgainstMover(score: NormalizedScore, mover: 'w' | 'b'): boolean {
  if (score.type !== 'mate') return false;
  return mover === 'w' ? score.value < 0 : score.value > 0;
}

export function classifyMove(input: ClassifyMoveInput): ClassifyMoveResult {
  const { move, evalBefore, evalAfter, inOpeningBookPhase } = input;
  const mover = move.color;

  const bestBeforeScore = evalBefore.score;
  const afterScore: NormalizedScore = move.isCheckmate
    ? { type: 'mate', value: mover === 'w' ? 1 : -1 }
    : evalAfter.score;

  const winPctBefore = scoreToWinPercent(bestBeforeScore, mover);
  const playedMatchesBest =
    move.uci === evalBefore.bestMove ||
    (evalBefore.lines[0]?.pv[0] !== undefined && move.uci === evalBefore.lines[0].pv[0]);

  const rawWinAfter = move.isCheckmate ? 100 : scoreToWinPercent(afterScore, mover);
  // Eliminate search-horizon jitter when the user actually played the engine's #1 move
  const winPctAfter = playedMatchesBest ? Math.max(rawWinAfter, winPctBefore) : rawWinAfter;
  const deltaWin = playedMatchesBest ? 0 : Math.max(0, winPctBefore - winPctAfter);
  const accuracy = computeMoveAccuracy(deltaWin);

  // 1. Opening book check (only during early continuous book phase)
  if (inOpeningBookPhase && move.ply <= 20) {
    const bookEntry = lookupOpening(move.fenAfter);
    if (bookEntry) {
      return {
        classification: 'book',
        winPctBefore,
        winPctAfter,
        deltaWin: 0,
        accuracy: 100,
        openingName: bookEntry.name,
      };
    }
  }

  // 2. Forced move (only 1 legal move)
  if (move.legalMoveCountBefore === 1) {
    return {
      classification: 'forced',
      winPctBefore,
      winPctAfter,
      deltaWin: 0,
      accuracy: 100,
    };
  }

  // 3. Explicit mate-blunder checks
  const allowedMate = !isMateAgainstMover(bestBeforeScore, mover) && isMateAgainstMover(afterScore, mover);
  const threwForcedMate =
    isMateForMover(bestBeforeScore, mover) && !isMateForMover(afterScore, mover) && winPctAfter < 85;

  if (allowedMate || threwForcedMate) {
    return {
      classification: 'blunder',
      winPctBefore,
      winPctAfter,
      deltaWin: Math.max(deltaWin, 35),
      accuracy: computeMoveAccuracy(Math.max(deltaWin, 35)),
    };
  }

  // 4. Brilliant / Great / Best checks when move is top choice (or near-zero loss)
  const secondLine = evalBefore.lines.find((l) => l.multipv === 2);
  const winSecondBefore = secondLine ? scoreToWinPercent(secondLine.score, mover) : null;
  const gapToSecond = winSecondBefore !== null ? winPctBefore - winSecondBefore : 0;

  // Material / tactical sacrifice heuristic for Brilliant (!!)
  const sign = mover === 'w' ? 1 : -1;
  const opponent = mover === 'w' ? 'b' : 'w';
  const materialDeltaForMover = (move.materialBalanceAfter - move.materialBalanceBefore) * sign;
  const movedPieceValue = PIECE_VALUES[move.piece];
  const capturedPieceValue = move.captured ? PIECE_VALUES[move.captured] : 0;

  let offersTacticalSacrifice = materialDeltaForMover <= -2;
  if (!offersTacticalSacrifice && movedPieceValue >= 3 && movedPieceValue > capturedPieceValue) {
    try {
      const chessAfter = new Chess(move.fenAfter);
      if (chessAfter.isAttacked(move.to as Square, opponent)) {
        offersTacticalSacrifice = true;
      }
    } catch {
      // Ignore invalid FEN edge cases in unit tests
    }
  }

  const isBrilliant =
    deltaWin <= 1.0 &&
    !move.isCheckmate &&
    winPctBefore >= 40 &&
    winPctBefore < 88 &&
    winPctAfter >= 55 &&
    gapToSecond >= 12 &&
    offersTacticalSacrifice;

  if (isBrilliant) {
    return {
      classification: 'brilliant',
      winPctBefore,
      winPctAfter,
      deltaWin,
      accuracy: 100,
    };
  }

  if ((playedMatchesBest || deltaWin <= 1.0) && gapToSecond >= 15 && winPctAfter >= 40) {
    return {
      classification: 'great',
      winPctBefore,
      winPctAfter,
      deltaWin,
      accuracy: 100,
    };
  }

  if (playedMatchesBest || deltaWin <= 0.5) {
    return {
      classification: 'best',
      winPctBefore,
      winPctAfter,
      deltaWin,
      accuracy: 100,
    };
  }

  // 5. Threshold-based tiers
  let classification: MoveClassification;
  if (deltaWin <= 2.0) {
    classification = 'excellent';
  } else if (deltaWin <= 5.0) {
    classification = 'good';
  } else if (deltaWin <= 10.0) {
    classification = 'inaccuracy';
  } else if (deltaWin <= 20.0) {
    classification = 'mistake';
  } else {
    classification = 'blunder';
  }

  return {
    classification,
    winPctBefore,
    winPctAfter,
    deltaWin,
    accuracy,
  };
}
