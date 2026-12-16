import { Chess } from 'chess.js';
import type { ParsedMove, PieceType } from '../types/chess';
import type { EngineAdapter, NormalizedScore, PositionEvaluation } from '../types/engine';
import type { AnalyzedMove } from '../types/review';
import { getMaterialBalance } from '../chess/material';
import { classifyMove } from '../analysis/moveClassifier';
import { buildCoachNote } from '../analysis/coachText';
import { uciPvToSan } from './uciParser';

export function getTerminalPositionEval(fen: string): PositionEvaluation | null {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) {
    const winner = chess.turn() === 'w' ? 'b' : 'w';
    return {
      fen,
      depth: 0,
      bestMove: '',
      lines: [],
      score: { type: 'mate', value: winner === 'w' ? 1 : -1 },
    };
  }
  if (chess.isDraw() || chess.isStalemate()) {
    return {
      fen,
      depth: 0,
      bestMove: '',
      lines: [],
      score: { type: 'cp', value: 0 },
    };
  }
  return null;
}

/**
 * Validates and applies a user move on a given FEN, returning a full ParsedMove
 * compatible with the move classifier and coach note generator.
 */
export function createParsedMove(
  fenBefore: string,
  from: string,
  to: string,
  ply: number,
  promotion?: PieceType
): ParsedMove | null {
  let chess: Chess;
  try {
    chess = new Chess(fenBefore);
  } catch {
    return null;
  }

  const legalMoveCountBefore = chess.moves().length;
  const materialBalanceBefore = getMaterialBalance(fenBefore);
  const fullMoveFromFen = parseInt(fenBefore.split(' ')[5] ?? '', 10);
  const moveNumber = Number.isFinite(fullMoveFromFen) && fullMoveFromFen > 0
    ? fullMoveFromFen
    : Math.max(1, Math.ceil(ply / 2));

  let played;
  try {
    played = chess.move({ from, to, promotion });
  } catch {
    return null;
  }

  if (!played) return null;

  const fenAfter = chess.fen();
  const materialBalanceAfter = getMaterialBalance(fenAfter);

  return {
    ply,
    moveNumber,
    color: played.color,
    san: played.san,
    uci: `${played.from}${played.to}${played.promotion ?? ''}`,
    from: played.from,
    to: played.to,
    piece: played.piece,
    captured: played.captured,
    promotion: played.promotion,
    isCapture: Boolean(played.captured),
    isCheck: chess.inCheck(),
    isCheckmate: chess.isCheckmate(),
    isCastle: played.flags.includes('k') || played.flags.includes('q'),
    fenBefore,
    fenAfter,
    legalMoveCountBefore,
    materialBalanceBefore,
    materialBalanceAfter,
  };
}

export interface EvaluateSingleMoveOptions {
  move: ParsedMove;
  engine: EngineAdapter;
  depth: number;
  evalBefore?: PositionEvaluation | null;
  inOpeningBookPhase?: boolean;
  signal?: AbortSignal;
  onLiveScore?: (score: NormalizedScore, depth: number) => void;
}

export interface EvaluateSingleMoveResult {
  analyzedMove: AnalyzedMove;
  evalBefore: PositionEvaluation;
  evalAfter: PositionEvaluation;
}

function uciMoveToSan(fen: string, uci: string): string {
  if (!uci || uci.length < 4) return '';
  const sanList = uciPvToSan(fen, [uci], 1);
  return sanList[0] ?? uci;
}

/**
 * Evaluates a single user-tested move with Stockfish, computing its evaluation,
 * move classification (Brilliant, Great, Best, Blunder, etc.), arrows, and coach note.
 */
export async function evaluateSingleMove(
  options: EvaluateSingleMoveOptions
): Promise<EvaluateSingleMoveResult> {
  const { move, engine, depth, inOpeningBookPhase = false, signal, onLiveScore } = options;

  await engine.init();
  if (signal?.aborted) {
    throw new Error('Analysis cancelled');
  }

  let evalBefore = options.evalBefore ?? null;
  if (!evalBefore) {
    evalBefore =
      getTerminalPositionEval(move.fenBefore) ??
      (await engine.analyzePosition(move.fenBefore, {
        depth,
        multiPv: 2,
      }));
  }

  if (signal?.aborted) {
    throw new Error('Analysis cancelled');
  }

  let evalAfter = getTerminalPositionEval(move.fenAfter);
  if (evalAfter) {
    onLiveScore?.(evalAfter.score, 0);
  } else {
    evalAfter = await engine.analyzePosition(move.fenAfter, {
      depth,
      multiPv: 2,
      onProgress: (line) => {
        if (signal?.aborted) return;
        if (line.multipv === 1) {
          onLiveScore?.(line.score, line.depth);
        }
      },
    });
  }

  if (signal?.aborted) {
    throw new Error('Analysis cancelled');
  }

  const classified = classifyMove({
    move,
    evalBefore,
    evalAfter,
    inOpeningBookPhase,
  });

  const bestMoveUci = evalBefore.bestMove || evalBefore.lines[0]?.pv[0] || '';
  const bestMoveSan = uciMoveToSan(move.fenBefore, bestMoveUci);

  const coachNote = buildCoachNote({
    move,
    classification: classified.classification,
    evalBefore: evalBefore.score,
    evalAfter: evalAfter.score,
    bestMoveSan,
    linesAfter: evalAfter.lines,
    openingName: classified.openingName,
  });

  const analyzedMove: AnalyzedMove = {
    ...move,
    classification: classified.classification,
    evalBefore: evalBefore.score,
    evalAfter: evalAfter.score,
    winPctBefore: classified.winPctBefore,
    winPctAfter: classified.winPctAfter,
    deltaWin: classified.deltaWin,
    accuracy: classified.accuracy,
    bestMoveUci,
    bestMoveSan,
    bestLinesBefore: evalBefore.lines,
    linesAfter: evalAfter.lines,
    openingName: classified.openingName,
    coachNote,
  };

  return {
    analyzedMove,
    evalBefore,
    evalAfter,
  };
}
