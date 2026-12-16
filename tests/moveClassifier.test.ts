import { describe, expect, it } from 'vitest';
import { classifyMove } from '../src/analysis/moveClassifier';
import { computeMoveAccuracy, computePlayerSummary } from '../src/analysis/accuracy';
import type { ParsedMove } from '../src/types/chess';
import type { PositionEvaluation } from '../src/types/engine';
import type { AnalyzedMove } from '../src/types/review';

function makeMove(overrides: Partial<ParsedMove> = {}): ParsedMove {
  return {
    ply: 11,
    moveNumber: 6,
    color: 'w',
    san: 'Qh5',
    uci: 'd1h5',
    from: 'd1',
    to: 'h5',
    piece: 'q',
    isCapture: false,
    isCheck: false,
    isCheckmate: false,
    isCastle: false,
    fenBefore: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    fenAfter: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/4P3/5N2/PPPP1PPP/RNB1KB1R b KQkq - 3 3',
    legalMoveCountBefore: 28,
    materialBalanceBefore: 0,
    materialBalanceAfter: 0,
    ...overrides,
  };
}

function makeEval(cp: number, bestMove = 'f1b5', secondCp?: number): PositionEvaluation {
  const lines = [
    { multipv: 1, depth: 15, score: { type: 'cp' as const, value: cp }, pv: [bestMove] },
  ];
  if (secondCp !== undefined) {
    lines.push({
      multipv: 2,
      depth: 15,
      score: { type: 'cp' as const, value: secondCp },
      pv: ['f1c4'],
    });
  }
  return {
    fen: '',
    depth: 15,
    bestMove,
    lines,
    score: { type: 'cp', value: cp },
  };
}

describe('moveClassifier & accuracy', () => {
  it('marks a huge win-probability drop as a blunder', () => {
    const res = classifyMove({
      move: makeMove({ uci: 'd1h5' }),
      evalBefore: makeEval(50, 'f1b5'),
      evalAfter: makeEval(-450, 'g7g6'),
      inOpeningBookPhase: false,
    });
    expect(res.classification).toBe('blunder');
    expect(res.deltaWin).toBeGreaterThan(20);
    expect(res.accuracy).toBeLessThan(40);
  });

  it('does NOT mark a 150cp drop while already +12.0 as a blunder', () => {
    const res = classifyMove({
      move: makeMove({ uci: 'd1h5' }),
      evalBefore: makeEval(1200, 'f1b5'),
      evalAfter: makeEval(1050, 'g7g6'),
      inOpeningBookPhase: false,
    });
    expect(['best', 'excellent', 'good']).toContain(res.classification);
  });

  it('marks the only winning move with a big MultiPV gap as Great Move', () => {
    const res = classifyMove({
      move: makeMove({ uci: 'f1b5' }),
      evalBefore: makeEval(300, 'f1b5', -50),
      evalAfter: makeEval(300, 'a7a6'),
      inOpeningBookPhase: false,
    });
    expect(res.classification).toBe('great');
    expect(res.accuracy).toBe(100);
  });

  it('marks a single legal move as Forced', () => {
    const res = classifyMove({
      move: makeMove({ legalMoveCountBefore: 1 }),
      evalBefore: makeEval(-200, 'd1h5'),
      evalAfter: makeEval(-200, 'a7a6'),
      inOpeningBookPhase: false,
    });
    expect(res.classification).toBe('forced');
  });

  it('marks allowing forced checkmate as a Blunder', () => {
    const evalAfterMate: PositionEvaluation = {
      fen: '',
      depth: 15,
      bestMove: 'd8h4',
      lines: [{ multipv: 1, depth: 15, score: { type: 'mate', value: -2 }, pv: ['d8h4'] }],
      score: { type: 'mate', value: -2 },
    };

    const res = classifyMove({
      move: makeMove({ uci: 'g2g4' }),
      evalBefore: makeEval(20, 'e2e4'),
      evalAfter: evalAfterMate,
      inOpeningBookPhase: false,
    });
    expect(res.classification).toBe('blunder');
  });

  it('computes sensible player accuracy summary', () => {
    expect(computeMoveAccuracy(0)).toBe(100);
    expect(computeMoveAccuracy(30)).toBeLessThan(35);

    const mockMoves: AnalyzedMove[] = [
      {
        ...makeMove({ color: 'w', ply: 1 }),
        classification: 'best',
        evalBefore: { type: 'cp', value: 20 },
        evalAfter: { type: 'cp', value: 20 },
        winPctBefore: 52,
        winPctAfter: 52,
        deltaWin: 0,
        accuracy: 100,
        bestMoveUci: 'e2e4',
        bestMoveSan: 'e4',
        bestLinesBefore: [],
        linesAfter: [],
        coachNote: '',
      },
      {
        ...makeMove({ color: 'w', ply: 3 }),
        classification: 'blunder',
        evalBefore: { type: 'cp', value: 20 },
        evalAfter: { type: 'cp', value: -500 },
        winPctBefore: 52,
        winPctAfter: 10,
        deltaWin: 42,
        accuracy: computeMoveAccuracy(42),
        bestMoveUci: 'g1f3',
        bestMoveSan: 'Nf3',
        bestLinesBefore: [],
        linesAfter: [],
        coachNote: '',
      },
    ];

    const summary = computePlayerSummary(mockMoves, 'w');
    expect(summary.counts.best).toBe(1);
    expect(summary.counts.blunder).toBe(1);
    expect(summary.accuracy).toBeGreaterThan(20);
    expect(summary.accuracy).toBeLessThan(70);
  });
});
