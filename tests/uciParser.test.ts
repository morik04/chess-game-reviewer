import { describe, expect, it } from 'vitest';
import { formatScore, parseUciBestMove, parseUciInfoLine, uciPvToSan } from '../src/engine/uciParser';

describe('uciParser', () => {
  it('parses centipawn score for White without flipping sign', () => {
    const line =
      'info depth 15 seldepth 22 multipv 1 score cp 145 nodes 120000 nps 400000 pv e2e4 e7e5 g1f3';
    const parsed = parseUciInfoLine(line, 'w');
    expect(parsed).not.toBeNull();
    expect(parsed?.depth).toBe(15);
    expect(parsed?.multipv).toBe(1);
    expect(parsed?.score).toEqual({ type: 'cp', value: 145 });
    expect(parsed?.pv).toEqual(['e2e4', 'e7e5', 'g1f3']);
  });

  it('flips score sign when Black is to move so positive always favors White', () => {
    const line = 'info depth 14 multipv 2 score cp 210 pv d7d5 e4d5';
    const parsed = parseUciInfoLine(line, 'b');
    expect(parsed?.score).toEqual({ type: 'cp', value: -210 });
    expect(parsed?.multipv).toBe(2);
  });

  it('normalizes mate scores for both White and Black', () => {
    const whiteMate = parseUciInfoLine('info depth 12 multipv 1 score mate 3 pv d1h5 g7g6 h5e5', 'w');
    expect(whiteMate?.score).toEqual({ type: 'mate', value: 3 });
    expect(formatScore(whiteMate!.score)).toBe('+M3');

    const blackMate = parseUciInfoLine('info depth 12 multipv 1 score mate 2 pv d8h4 g2g3', 'b');
    expect(blackMate?.score).toEqual({ type: 'mate', value: -2 });
    expect(formatScore(blackMate!.score)).toBe('-M2');
  });

  it('ignores upperbound / lowerbound info lines', () => {
    const line = 'info depth 12 multipv 1 score cp 80 lowerbound pv e2e4';
    expect(parseUciInfoLine(line, 'w')).toBeNull();
  });

  it('parses bestmove and converts UCI PV to SAN', () => {
    expect(parseUciBestMove('bestmove e2e4 ponder e7e5')).toEqual({
      bestMove: 'e2e4',
      ponder: 'e7e5',
    });

    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(uciPvToSan(startFen, ['e2e4', 'e7e5', 'g1f3', 'b8c6'])).toEqual([
      'e4',
      'e5',
      'Nf3',
      'Nc6',
    ]);
  });
});
