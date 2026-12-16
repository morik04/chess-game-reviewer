import { Chess } from 'chess.js';
import type { GameMetadata, ParsedGame, ParsedMove, PieceType } from '../types/chess';
import { getMaterialBalance } from './material';
import { lookupOpening } from './openingBook';

/**
 * Cleans common PGN quirks from Chess.com, Lichess, and broadcast exports.
 */
export function sanitizePgn(raw: string): string {
  let text = raw.replace(/^\uFEFF/, '').trim();
  text = text.replace(/\r\n/g, '\n');

  // Remove brace comments (e.g. {[%clk 0:09:59.2]} or commentary)
  text = text.replace(/\{[^}]*\}/g, ' ');
  // Remove semicolon comments to end of line
  text = text.replace(/;[^\n]*/g, '');
  // Remove numeric annotation glyphs like $1, $2, $14
  text = text.replace(/\$\d+/g, ' ');
  // Remove recursive variations (...) iteratively
  let prev = '';
  while (prev !== text) {
    prev = text;
    text = text.replace(/\([^()]*\)/g, ' ');
  }
  // Remove inline annotation glyphs attached to SAN moves (!, ?, !?, ?!, !!, ??)
  // Only strip them outside of header lines
  const lines = text.split('\n').map((line) => {
    if (line.trim().startsWith('[')) return line.trim();
    return line.replace(/[!?]+/g, '');
  });

  return lines.join('\n').trim();
}

export function parsePgnGame(rawPgn: string): ParsedGame {
  const trimmed = rawPgn.trim();
  if (!trimmed) {
    throw new Error('Please paste a PGN game before loading.');
  }

  const sanitized = sanitizePgn(trimmed);
  const loader = new Chess();

  try {
    loader.loadPgn(sanitized);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid PGN format';
    throw new Error(`Could not parse PGN: ${message}`);
  }

  const headers = loader.getHeaders();
  const verboseHistory = loader.history({ verbose: true });

  if (verboseHistory.length === 0) {
    throw new Error('No valid chess moves were found in the pasted PGN.');
  }

  const initialFen = headers.FEN || new Chess().fen();
  const replayer = new Chess(initialFen);
  const moves: ParsedMove[] = [];

  let detectedOpeningName = headers.Opening;
  let detectedOpeningEco = headers.ECO;

  for (let idx = 0; idx < verboseHistory.length; idx++) {
    const h = verboseHistory[idx];
    const fenBefore = replayer.fen();
    const legalMoveCountBefore = replayer.moves().length;
    const materialBalanceBefore = getMaterialBalance(fenBefore);

    const played = replayer.move({
      from: h.from,
      to: h.to,
      promotion: h.promotion as PieceType | undefined,
    });

    if (!played) {
      throw new Error(`Failed to replay move ${idx + 1} (${h.san}).`);
    }

    const fenAfter = replayer.fen();
    const materialBalanceAfter = getMaterialBalance(fenAfter);
    const ply = idx + 1;

    const book = lookupOpening(fenAfter);
    if (book) {
      detectedOpeningName = book.name;
      detectedOpeningEco = book.eco;
    }

    moves.push({
      ply,
      moveNumber: Math.ceil(ply / 2),
      color: played.color,
      san: played.san,
      uci: `${played.from}${played.to}${played.promotion ?? ''}`,
      from: played.from,
      to: played.to,
      piece: played.piece,
      captured: played.captured,
      promotion: played.promotion,
      isCapture: Boolean(played.captured),
      isCheck: replayer.inCheck(),
      isCheckmate: replayer.isCheckmate(),
      isCastle: played.flags.includes('k') || played.flags.includes('q'),
      fenBefore,
      fenAfter,
      legalMoveCountBefore,
      materialBalanceBefore,
      materialBalanceAfter,
    });
  }

  const metadata: GameMetadata = {
    white: headers.White || 'White',
    black: headers.Black || 'Black',
    whiteElo: headers.WhiteElo && headers.WhiteElo !== '?' ? headers.WhiteElo : undefined,
    blackElo: headers.BlackElo && headers.BlackElo !== '?' ? headers.BlackElo : undefined,
    result: headers.Result || '*',
    event: headers.Event && headers.Event !== '?' ? headers.Event : undefined,
    date: headers.Date && headers.Date !== '????.??.??' ? headers.Date : undefined,
    eco: detectedOpeningEco,
    opening: detectedOpeningName,
  };

  return {
    metadata,
    initialFen,
    moves,
    rawPgn: trimmed,
  };
}
