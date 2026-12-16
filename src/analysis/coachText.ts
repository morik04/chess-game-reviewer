import type { ParsedMove } from '../types/chess';
import type { NormalizedScore, PvLine } from '../types/engine';
import type { MoveClassification } from '../types/review';
import { formatScore, uciPvToSan } from '../engine/uciParser';

export function buildCoachNote(params: {
  move: ParsedMove;
  classification: MoveClassification;
  evalBefore: NormalizedScore;
  evalAfter: NormalizedScore;
  bestMoveSan: string;
  linesAfter: PvLine[];
  openingName?: string;
}): string {
  const { move, classification, evalBefore, evalAfter, bestMoveSan, linesAfter, openingName } = params;
  const evalText = formatScore(evalAfter);

  if (move.isCheckmate) {
    return `${move.san} delivers checkmate! Game over.`;
  }

  switch (classification) {
    case 'book':
      return openingName
        ? `${move.san} is a standard book move in the ${openingName}.`
        : `${move.san} is a standard opening book move.`;

    case 'forced':
      return `${move.san} was the only legal move in this position.`;

    case 'brilliant':
      return `${move.san}!! is a brilliant move, finding a sharp idea that keeps the evaluation at ${evalText}.`;

    case 'great':
      return `${move.san}! is a great find — it was the only strong move in a critical position (${evalText}).`;

    case 'best':
      return `${move.san} is the engine's top choice (${evalText}).`;

    case 'excellent':
      return `${move.san} is an excellent move (${evalText})${
        bestMoveSan && bestMoveSan !== move.san ? `, almost equal to ${bestMoveSan}.` : '.'
      }`;

    case 'good':
      return `${move.san} is a solid move (${evalText})${
        bestMoveSan && bestMoveSan !== move.san ? `, though ${bestMoveSan} was slightly more precise.` : '.'
      }`;

    case 'inaccuracy': {
      const alt = bestMoveSan && bestMoveSan !== move.san ? ` ${bestMoveSan} was better.` : '';
      return `${move.san}?! is an inaccuracy (${formatScore(evalBefore)} → ${evalText}).${alt}`;
    }

    case 'mistake': {
      const refutationSan = linesAfter[0]?.pv?.length ? uciPvToSan(move.fenAfter, linesAfter[0].pv, 1)[0] : undefined;
      const refutation = refutationSan ? ` It allows ${refutationSan}.` : '';
      const alt = bestMoveSan && bestMoveSan !== move.san ? ` Better was ${bestMoveSan}.` : '';
      return `${move.san}? is a mistake (${formatScore(evalBefore)} → ${evalText}).${refutation}${alt}`;
    }

    case 'blunder': {
      const refutationSan = linesAfter[0]?.pv?.length ? uciPvToSan(move.fenAfter, linesAfter[0].pv, 1)[0] : undefined;
      const refutation = refutationSan ? ` Opponent can punish with ${refutationSan}.` : '';
      const alt = bestMoveSan && bestMoveSan !== move.san ? ` Best was ${bestMoveSan}.` : '';
      return `${move.san}?? is a blunder (${formatScore(evalBefore)} → ${evalText}).${refutation}${alt}`;
    }
  }
}
