import { describe, expect, it } from 'vitest';
import { getMoveSoundType, playChessSound, preloadChessSounds } from '../src/audio/chessSounds';

describe('chessSounds', () => {
  it('selects move sound types in priority order', () => {
    expect(getMoveSoundType({})).toBe('move');
    expect(getMoveSoundType({ isOpponent: true })).toBe('move-opponent');
    expect(getMoveSoundType({ isCapture: true, isOpponent: true })).toBe('capture');
    expect(getMoveSoundType({ isCastle: true })).toBe('castle');
    expect(getMoveSoundType({ promotion: 'q', isCapture: true })).toBe('promote');
    expect(getMoveSoundType({ isCheck: true, isCapture: true })).toBe('check');
    expect(getMoveSoundType({ isCheckmate: true, isCheck: true, isCapture: true })).toBe('checkmate');
  });

  it('does not throw when AudioContext/window is unavailable', () => {
    expect(() => preloadChessSounds()).not.toThrow();
    expect(() => playChessSound('move')).not.toThrow();
    expect(() => playChessSound('move-opponent')).not.toThrow();
    expect(() => playChessSound('capture')).not.toThrow();
    expect(() => playChessSound('castle')).not.toThrow();
    expect(() => playChessSound('check')).not.toThrow();
    expect(() => playChessSound('checkmate')).not.toThrow();
    expect(() => playChessSound('promote')).not.toThrow();
    expect(() => playChessSound('illegal')).not.toThrow();
  });
});
