export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface PieceOnSquare {
  square: string;
  color: PieceColor;
  type: PieceType;
}

export interface GameMetadata {
  white: string;
  black: string;
  whiteElo?: string;
  blackElo?: string;
  result: string;
  event?: string;
  date?: string;
  eco?: string;
  opening?: string;
}

export interface ParsedMove {
  /** 1-based half-move index */
  ply: number;
  /** 1-based full move number */
  moveNumber: number;
  color: PieceColor;
  san: string;
  uci: string;
  from: string;
  to: string;
  piece: PieceType;
  captured?: PieceType;
  promotion?: PieceType;
  isCapture: boolean;
  isCheck: boolean;
  isCheckmate: boolean;
  isCastle: boolean;
  fenBefore: string;
  fenAfter: string;
  legalMoveCountBefore: number;
  /** Positive = White ahead, negative = Black ahead */
  materialBalanceBefore: number;
  materialBalanceAfter: number;
}

export interface ParsedGame {
  metadata: GameMetadata;
  initialFen: string;
  moves: ParsedMove[];
  rawPgn: string;
}

export interface MaterialSummary {
  /** Pieces captured by White (i.e., Black pieces missing from board) */
  capturedByWhite: PieceType[];
  /** Pieces captured by Black (i.e., White pieces missing from board) */
  capturedByBlack: PieceType[];
  /** Positive = White ahead, negative = Black ahead */
  advantage: number;
}
