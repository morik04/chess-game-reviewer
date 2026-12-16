import { describe, expect, it } from 'vitest';
import { parsePgnGame, sanitizePgn } from '../src/chess/pgnParser';
import { SAMPLE_GAMES } from '../src/chess/sampleGames';

describe('pgnParser', () => {
  it('parses the Opera Game cleanly with headers and checkmate flag', () => {
    const parsed = parsePgnGame(SAMPLE_GAMES[0].pgn);
    expect(parsed.metadata.white).toBe('Paul Morphy');
    expect(parsed.metadata.result).toBe('1-0');
    expect(parsed.moves.length).toBe(33);
    expect(parsed.moves[0].san).toBe('e4');
    expect(parsed.moves[0].uci).toBe('e2e4');
    expect(parsed.moves[parsed.moves.length - 1].san).toBe('Rd8#');
    expect(parsed.moves[parsed.moves.length - 1].isCheckmate).toBe(true);
  });

  it('parses all famous sample games cleanly through checkmate', () => {
    expect(SAMPLE_GAMES.length).toBe(3);
    for (const sample of SAMPLE_GAMES) {
      const parsed = parsePgnGame(sample.pgn);
      expect(parsed.moves.length).toBeGreaterThan(20);
      expect(parsed.moves[parsed.moves.length - 1].isCheckmate).toBe(true);
    }
  });

  it('strips Chess.com clock comments, eval tags, NAGs, and variations', () => {
    const messyPgn = `[Event "Live Chess"]
[White "Alice"]
[Black "Bob"]

1. e4 {[%clk 0:09:59.8]} 1... e5 {[%clk 0:09:58.1]} 2. Nf3! $1 (2. d4 exd4) Nc6?! 3. Bb5 a6 1-0`;

    const cleaned = sanitizePgn(messyPgn);
    expect(cleaned).not.toContain('%clk');
    expect(cleaned).not.toContain('$1');
    expect(cleaned).not.toContain('2. d4');

    const parsed = parsePgnGame(messyPgn);
    expect(parsed.moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6']);
    expect(parsed.metadata.opening).toContain('Ruy Lopez');
  });

  it('throws a friendly error on empty or invalid PGN', () => {
    expect(() => parsePgnGame('   ')).toThrow(/paste a PGN/i);
    expect(() => parsePgnGame('1. Zz9 invalidmove')).toThrow(/Could not parse PGN/i);
  });
});
