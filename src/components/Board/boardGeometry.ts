import type { BoardTheme } from '../../store/useReviewStore';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

export interface BoardPalette {
  light: string;
  dark: string;
  coordLight: string;
  coordDark: string;
  lastMoveLight: string;
  lastMoveDark: string;
}

export const BOARD_THEMES: Record<BoardTheme, BoardPalette> = {
  classic: {
    light: '#eeeed2',
    dark: '#769656',
    coordLight: '#769656',
    coordDark: '#eeeed2',
    lastMoveLight: '#f6f669',
    lastMoveDark: '#baca2b',
  },
  slate: {
    light: '#dee3e6',
    dark: '#8ca2ad',
    coordLight: '#6b828e',
    coordDark: '#eef2f5',
    lastMoveLight: '#cde396',
    lastMoveDark: '#9bb56c',
  },
  wood: {
    light: '#f0d9b5',
    dark: '#b58863',
    coordLight: '#9c6e4b',
    coordDark: '#f4e3c7',
    lastMoveLight: '#cdd26a',
    lastMoveDark: '#aaa23a',
  },
};

export function squareToGrid(square: string, flipped: boolean): { col: number; row: number } {
  const file = square.charCodeAt(0) - 97; // 0..7
  const rank = parseInt(square[1], 10) - 1; // 0..7
  const col = flipped ? 7 - file : file;
  const row = flipped ? rank : 7 - rank;
  return { col, row };
}

export function squareToSvgCenter(square: string, flipped: boolean): { x: number; y: number } {
  const { col, row } = squareToGrid(square, flipped);
  return {
    x: col * 100 + 50,
    y: row * 100 + 50,
  };
}

export function isLightSquare(fileIdx: number, rankIdxFromBottom: number): boolean {
  return (fileIdx + rankIdxFromBottom) % 2 === 1;
}
