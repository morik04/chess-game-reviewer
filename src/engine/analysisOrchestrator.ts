import { Chess } from 'chess.js';
import type { ParsedGame } from '../types/chess';
import type { EngineAdapter, PositionEvaluation } from '../types/engine';
import type { AnalyzedMove, GameReviewSummary } from '../types/review';
import { classifyMove } from '../analysis/moveClassifier';
import { computePlayerSummary } from '../analysis/accuracy';
import { buildCoachNote } from '../analysis/coachText';
import { uciPvToSan } from './uciParser';
import { lookupOpening } from '../chess/openingBook';

export interface AnalysisProgressEvent {
  completedPositions: number;
  totalPositions: number;
  currentDepth?: number;
  nps?: number;
  analyzedMoves: AnalyzedMove[];
  summary: GameReviewSummary;
  initialEval?: PositionEvaluation;
}

export interface RunGameAnalysisOptions {
  game: ParsedGame;
  engine: EngineAdapter;
  depth: number;
  signal: AbortSignal;
  onProgress: (event: AnalysisProgressEvent) => void;
}

function getTerminalEval(fen: string): PositionEvaluation | null {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) {
    // Side to move is checkmated -> the opposite side won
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

function uciMoveToSan(fen: string, uci: string): string {
  if (!uci || uci.length < 4) return '';
  const sanList = uciPvToSan(fen, [uci], 1);
  return sanList[0] ?? uci;
}

export async function runGameAnalysis(options: RunGameAnalysisOptions): Promise<{
  analyzedMoves: AnalyzedMove[];
  summary: GameReviewSummary;
  initialEval: PositionEvaluation;
}> {
  const { game, engine, depth, signal, onProgress } = options;

  await engine.init();

  if (signal.aborted) {
    throw new Error('Analysis cancelled');
  }

  // Evaluate position 0 (initial FEN) through position N (after final move)
  const positions: string[] = [game.initialFen, ...game.moves.map((m) => m.fenAfter)];
  const totalPositions = positions.length;
  const evals: PositionEvaluation[] = [];
  const analyzedMoves: AnalyzedMove[] = [];

  let inOpeningBookPhase = true;
  let lastOpeningName = game.metadata.opening;
  let lastOpeningEco = game.metadata.eco;

  const evaluatePos = async (idx: number): Promise<PositionEvaluation> => {
    const fen = positions[idx];
    const terminal = getTerminalEval(fen);
    if (terminal) return terminal;

    // For early known book positions, use a shallower quick eval to keep review snappy
    const isEarlyBook =
      idx > 0 && inOpeningBookPhase && idx <= 12 && Boolean(lookupOpening(fen));
    const effectiveDepth = isEarlyBook ? Math.min(depth, 10) : depth;

    return engine.analyzePosition(fen, {
      depth: effectiveDepth,
      multiPv: 2,
      onProgress: (line) => {
        if (signal.aborted) return;
        if (line.multipv === 1 && line.depth % 3 === 0) {
          const summary: GameReviewSummary = {
            white: computePlayerSummary(analyzedMoves, 'w'),
            black: computePlayerSummary(analyzedMoves, 'b'),
            openingName: lastOpeningName,
            openingEco: lastOpeningEco,
          };
          onProgress({
            completedPositions: idx,
            totalPositions,
            currentDepth: line.depth,
            nps: line.nps,
            analyzedMoves: [...analyzedMoves],
            summary,
            initialEval: evals[0],
          });
        }
      },
    });
  };

  for (let i = 0; i < totalPositions; i++) {
    if (signal.aborted) {
      engine.stop();
      throw new Error('Analysis cancelled');
    }

    const posEval = await evaluatePos(i);
    evals.push(posEval);

    if (i > 0) {
      const move = game.moves[i - 1];
      const evalBefore = evals[i - 1];
      const evalAfter = posEval;

      const classified = classifyMove({
        move,
        evalBefore,
        evalAfter,
        inOpeningBookPhase,
      });

      if (classified.classification !== 'book') {
        inOpeningBookPhase = false;
      } else if (classified.openingName) {
        const entry = lookupOpening(move.fenAfter);
        lastOpeningName = classified.openingName;
        if (entry?.eco) lastOpeningEco = entry.eco;
      }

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

      analyzedMoves.push({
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
      });
    }

    const summary: GameReviewSummary = {
      white: computePlayerSummary(analyzedMoves, 'w'),
      black: computePlayerSummary(analyzedMoves, 'b'),
      openingName: lastOpeningName,
      openingEco: lastOpeningEco,
    };

    onProgress({
      completedPositions: i + 1,
      totalPositions,
      currentDepth: posEval.depth,
      analyzedMoves: [...analyzedMoves],
      summary,
      initialEval: evals[0],
    });
  }

  const finalSummary: GameReviewSummary = {
    white: computePlayerSummary(analyzedMoves, 'w'),
    black: computePlayerSummary(analyzedMoves, 'b'),
    openingName: lastOpeningName,
    openingEco: lastOpeningEco,
  };

  return {
    analyzedMoves,
    summary: finalSummary,
    initialEval: evals[0],
  };
}
