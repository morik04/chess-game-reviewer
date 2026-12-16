import { describe, expect, it, vi } from 'vitest';
import { createParsedMove, evaluateSingleMove } from '../src/engine/moveEvaluator';
import type { EngineAdapter, PositionEvaluation } from '../src/types/engine';

function createMockEngine(evalByFen: Record<string, PositionEvaluation>): EngineAdapter {
  return {
    init: vi.fn(async () => ({ ready: true, variant: 'single-threaded' as const })),
    getStatus: () => ({ ready: true, variant: 'single-threaded' as const }),
    analyzePosition: vi.fn(async (fen, opts) => {
      const result = evalByFen[fen];
      if (!result) {
        throw new Error(`Unexpected FEN in mock engine: ${fen}`);
      }
      if (result.lines[0]) {
        opts.onProgress?.(result.lines[0]);
      }
      return result;
    }),
    stop: vi.fn(),
    terminate: vi.fn(),
  };
}

describe('moveEvaluator', () => {
  it('parses legal moves and rejects illegal moves', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const legal = createParsedMove(startFen, 'e2', 'e4', 1);
    expect(legal).not.toBeNull();
    expect(legal?.san).toBe('e4');
    expect(legal?.uci).toBe('e2e4');
    expect(legal?.moveNumber).toBe(1);
    expect(legal?.legalMoveCountBefore).toBe(20);

    const illegal = createParsedMove(startFen, 'e2', 'e5', 1);
    expect(illegal).toBeNull();
  });

  it('evaluates a tested blunder move, streams live eval, and reuses cached evalBefore', async () => {
    const fenBefore = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2';
    const move = createParsedMove(fenBefore, 'f7', 'f6', 4);
    expect(move).not.toBeNull();

    const evalBefore: PositionEvaluation = {
      fen: fenBefore,
      depth: 12,
      bestMove: 'b8c6',
      score: { type: 'cp', value: 25 },
      lines: [
        { multipv: 1, depth: 12, score: { type: 'cp', value: 25 }, pv: ['b8c6', 'f1b5'] },
        { multipv: 2, depth: 12, score: { type: 'cp', value: 40 }, pv: ['g8f6', 'f3e5'] },
      ],
    };

    const evalAfter: PositionEvaluation = {
      fen: move!.fenAfter,
      depth: 12,
      bestMove: 'f3e5',
      score: { type: 'cp', value: 380 },
      lines: [
        { multipv: 1, depth: 12, score: { type: 'cp', value: 380 }, pv: ['f3e5', 'f6e5', 'd1h5'] },
      ],
    };

    const engine = createMockEngine({ [move!.fenAfter]: evalAfter });
    const liveScores: number[] = [];

    const result = await evaluateSingleMove({
      move: move!,
      engine,
      depth: 12,
      evalBefore,
      onLiveScore: (score) => {
        if (score.type === 'cp') liveScores.push(score.value);
      },
    });

    // Only fenAfter should be queried when evalBefore is already provided
    expect(engine.analyzePosition).toHaveBeenCalledTimes(1);
    expect(liveScores).toEqual([380]);
    expect(result.analyzedMove.classification).toBe('blunder');
    expect(result.analyzedMove.evalAfter).toEqual({ type: 'cp', value: 380 });
    expect(result.analyzedMove.bestMoveSan).toBe('Nc6');
  });

  it('handles checkmate immediately without asking Stockfish to analyze fenAfter', async () => {
    // Scholar's mate position: White to play Qxf7#
    const fenBefore = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
    const mateMove = createParsedMove(fenBefore, 'h5', 'f7', 7);
    expect(mateMove?.isCheckmate).toBe(true);

    const evalBefore: PositionEvaluation = {
      fen: fenBefore,
      depth: 12,
      bestMove: 'h5f7',
      score: { type: 'mate', value: 1 },
      lines: [
        { multipv: 1, depth: 12, score: { type: 'mate', value: 1 }, pv: ['h5f7'] },
        { multipv: 2, depth: 12, score: { type: 'cp', value: 50 }, pv: ['d2d3'] },
      ],
    };

    const engine = createMockEngine({});
    const result = await evaluateSingleMove({
      move: mateMove!,
      engine,
      depth: 12,
      evalBefore,
    });

    expect(engine.analyzePosition).not.toHaveBeenCalled();
    expect(result.analyzedMove.evalAfter).toEqual({ type: 'mate', value: 1 });
    expect(['best', 'great']).toContain(result.analyzedMove.classification);
  });
});
