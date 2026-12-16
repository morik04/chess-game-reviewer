import { Chess } from 'chess.js';
import type { NormalizedScore, PvLine } from '../types/engine';
import type { PieceColor } from '../types/chess';

export interface ParsedBestMove {
  bestMove: string;
  ponder?: string;
}

/**
 * Parses a UCI `info` output line into a PvLine normalized to White's perspective.
 * Returns null for non-score lines or upperbound/lowerbound aspiration lines.
 */
export function parseUciInfoLine(line: string, sideToMove: PieceColor): PvLine | null {
  if (!line.startsWith('info ')) return null;
  // Skip aspiration window bounds that are not exact scores
  if (line.includes(' upperbound') || line.includes(' lowerbound')) return null;

  const tokens = line.trim().split(/\s+/);
  let depth = 0;
  let multipv = 1;
  let scoreType: 'cp' | 'mate' | null = null;
  let scoreValue = 0;
  let nodes: number | undefined;
  let nps: number | undefined;
  let pv: string[] = [];

  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === 'depth' && i + 1 < tokens.length) {
      depth = parseInt(tokens[++i], 10);
    } else if (token === 'multipv' && i + 1 < tokens.length) {
      multipv = parseInt(tokens[++i], 10);
    } else if (token === 'nodes' && i + 1 < tokens.length) {
      nodes = parseInt(tokens[++i], 10);
    } else if (token === 'nps' && i + 1 < tokens.length) {
      nps = parseInt(tokens[++i], 10);
    } else if (token === 'score' && i + 2 < tokens.length) {
      const kind = tokens[i + 1];
      const raw = parseInt(tokens[i + 2], 10);
      if ((kind === 'cp' || kind === 'mate') && !Number.isNaN(raw)) {
        scoreType = kind;
        scoreValue = raw;
        i += 2;
      }
    } else if (token === 'pv') {
      pv = tokens.slice(i + 1);
      break;
    }
  }

  if (!scoreType || pv.length === 0) return null;

  // UCI reports score from side-to-move's perspective -> flip for Black so + always favors White
  const sign = sideToMove === 'w' ? 1 : -1;
  const normalized: NormalizedScore = {
    type: scoreType,
    value: scoreValue * sign,
  };

  return {
    multipv,
    depth,
    score: normalized,
    pv,
    nodes,
    nps,
  };
}

export function parseUciBestMove(line: string): ParsedBestMove | null {
  if (!line.startsWith('bestmove ')) return null;
  const tokens = line.trim().split(/\s+/);
  const bestMove = tokens[1];
  if (!bestMove) return null;
  const ponderIdx = tokens.indexOf('ponder');
  const ponder = ponderIdx !== -1 && ponderIdx + 1 < tokens.length ? tokens[ponderIdx + 1] : undefined;
  return { bestMove, ponder };
}

export function getSideToMoveFromFen(fen: string): PieceColor {
  const parts = fen.split(' ');
  return parts[1] === 'b' ? 'b' : 'w';
}

export function formatScore(score: NormalizedScore): string {
  if (score.type === 'mate') {
    if (score.value === 0) return '#';
    const prefix = score.value > 0 ? '+' : '-';
    return `${prefix}M${Math.abs(score.value)}`;
  }
  const pawns = score.value / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`;
}

/**
 * Converts a sequence of UCI moves (e.g. ["e2e4", "e7e5"]) to SAN moves starting from a FEN.
 */
export function uciPvToSan(fen: string, uciMoves: string[], maxMoves = 6): string[] {
  const chess = new Chess(fen);
  const sanMoves: string[] = [];
  const limit = Math.min(uciMoves.length, maxMoves);

  for (let i = 0; i < limit; i++) {
    const uci = uciMoves[i];
    if (!uci || uci.length < 4) break;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    try {
      const moved = chess.move({ from, to, promotion });
      if (!moved) break;
      sanMoves.push(moved.san);
    } catch {
      break;
    }
  }

  return sanMoves;
}
