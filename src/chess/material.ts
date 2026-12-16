import { Chess } from 'chess.js';
import type { MaterialSummary, PieceOnSquare, PieceType } from '../types/chess';

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const STARTING_COUNTS: Record<PieceType, number> = {
  q: 1,
  r: 2,
  b: 2,
  n: 2,
  p: 8,
  k: 1,
};

const DISPLAY_ORDER: PieceType[] = ['q', 'r', 'b', 'n', 'p'];

export function getPiecesFromFen(fen: string): PieceOnSquare[] {
  const chess = new Chess(fen);
  const board = chess.board();
  const pieces: PieceOnSquare[] = [];

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r][f];
      if (cell) {
        pieces.push({
          square: cell.square,
          color: cell.color,
          type: cell.type,
        });
      }
    }
  }
  return pieces;
}

export function getMaterialBalance(fen: string): number {
  const pieces = getPiecesFromFen(fen);
  let balance = 0;
  for (const p of pieces) {
    const val = PIECE_VALUES[p.type];
    balance += p.color === 'w' ? val : -val;
  }
  return balance;
}

export function getMaterialSummary(fen: string): MaterialSummary {
  const pieces = getPiecesFromFen(fen);
  const currentWhite: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  const currentBlack: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };

  let whiteScore = 0;
  let blackScore = 0;

  for (const p of pieces) {
    if (p.color === 'w') {
      currentWhite[p.type]++;
      whiteScore += PIECE_VALUES[p.type];
    } else {
      currentBlack[p.type]++;
      blackScore += PIECE_VALUES[p.type];
    }
  }

  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];

  for (const type of DISPLAY_ORDER) {
    const missingBlack = Math.max(0, STARTING_COUNTS[type] - currentBlack[type]);
    for (let i = 0; i < missingBlack; i++) {
      capturedByWhite.push(type);
    }
    const missingWhite = Math.max(0, STARTING_COUNTS[type] - currentWhite[type]);
    for (let i = 0; i < missingWhite; i++) {
      capturedByBlack.push(type);
    }
  }

  return {
    capturedByWhite,
    capturedByBlack,
    advantage: whiteScore - blackScore,
  };
}
