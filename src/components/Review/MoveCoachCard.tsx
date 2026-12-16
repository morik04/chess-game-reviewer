import React, { useMemo } from 'react';
import { Eye, Play, RotateCcw, Sparkles } from 'lucide-react';
import type { AnalyzedMove } from '../../types/review';
import type { PreviewLineState } from '../../store/useReviewStore';
import { CLASSIFICATION_META } from '../../analysis/moveClassifier';
import { formatScore, uciPvToSan } from '../../engine/uciParser';

interface MoveCoachCardProps {
  move: AnalyzedMove | null;
  previewLine: PreviewLineState | null;
  onStartPreview: (preview: PreviewLineState) => void;
  onStopPreview: () => void;
  onStepPreview: (delta: number) => void;
}

export const MoveCoachCard: React.FC<MoveCoachCardProps> = ({
  move,
  previewLine,
  onStartPreview,
  onStopPreview,
  onStepPreview,
}) => {
  const bestPvSan = useMemo(() => {
    if (!move || !move.bestLinesBefore[0]?.pv.length) return [];
    return uciPvToSan(move.fenBefore, move.bestLinesBefore[0].pv, 6);
  }, [move]);

  const refutationPvSan = useMemo(() => {
    if (!move || !move.linesAfter[0]?.pv.length) return [];
    return uciPvToSan(move.fenAfter, move.linesAfter[0].pv, 6);
  }, [move]);

  if (previewLine) {
    return (
      <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <Eye className="h-4 w-4" />
            <span>{previewLine.label}</span>
          </div>
          <button
            type="button"
            onClick={onStopPreview}
            className="inline-flex items-center gap-1 rounded bg-neutral-800 px-2 py-1 text-xs font-medium text-neutral-200 transition hover:bg-neutral-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Return to Game
          </button>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {previewLine.sanMoves.map((san, idx) => {
            const isCurrent = idx + 1 === previewLine.step;
            return (
              <button
                key={`${san}-${idx}`}
                type="button"
                onClick={() => onStepPreview(idx + 1 - previewLine.step)}
                className={`rounded px-1.5 py-0.5 font-mono text-xs transition ${
                  isCurrent
                    ? 'bg-emerald-500 font-bold text-neutral-950'
                    : 'bg-neutral-800/80 text-neutral-300 hover:bg-neutral-700'
                }`}
              >
                {san}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-neutral-400">
          Use ← / → keys or click moves above to step through this engine line.
        </p>
      </div>
    );
  }

  if (!move) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/90 p-3 text-xs text-neutral-400">
        <div className="flex items-center gap-2 font-medium text-neutral-200">
          <Sparkles className="h-4 w-4 text-emerald-400" />
          <span>Starting Position</span>
        </div>
        <p className="mt-1">
          Step through the moves or run Stockfish review to see move classifications, best-move arrows, and refutations.
        </p>
      </div>
    );
  }

  const meta = CLASSIFICATION_META[move.classification];
  const isSuboptimal =
    move.classification === 'inaccuracy' ||
    move.classification === 'mistake' ||
    move.classification === 'blunder';

  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/90 p-3">
      {/* Header row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold text-white shadow"
            style={{ backgroundColor: meta.color }}
          >
            {meta.symbol}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-neutral-100">
                {move.moveNumber}.{move.color === 'b' ? '.. ' : ' '}
                {move.san}
              </span>
              <span className="text-xs font-semibold" style={{ color: meta.color }}>
                {meta.label}
              </span>
            </div>
          </div>
        </div>
        <span className="rounded bg-neutral-800 px-2 py-0.5 font-mono text-xs font-bold text-neutral-200">
          {formatScore(move.evalAfter)}
        </span>
      </div>

      {/* Coach explanation */}
      <p className="mt-2 text-xs leading-relaxed text-neutral-300">{move.coachNote}</p>

      {/* Engine Lines + Preview Action Buttons */}
      {(bestPvSan.length > 0 || refutationPvSan.length > 0) && (
        <div className="mt-2.5 space-y-1.5 border-t border-neutral-800 pt-2.5">
          {isSuboptimal && bestPvSan.length > 0 && move.bestLinesBefore[0] && (
            <div className="flex items-center justify-between gap-2 rounded bg-neutral-950/80 px-2 py-1.5">
              <div className="min-w-0 truncate font-mono text-[11px] text-neutral-300">
                <span className="mr-1.5 font-semibold text-lime-400">
                  Best ({formatScore(move.bestLinesBefore[0].score)}):
                </span>
                {bestPvSan.join(' ')}
              </div>
              <button
                type="button"
                onClick={() =>
                  onStartPreview({
                    baseFen: move.fenBefore,
                    uciMoves: move.bestLinesBefore[0].pv.slice(0, 6),
                    sanMoves: bestPvSan,
                    step: 1,
                    label: `Best Line instead of ${move.san}`,
                  })
                }
                className="inline-flex shrink-0 items-center gap-1 rounded bg-lime-500/20 px-2 py-0.5 text-[11px] font-semibold text-lime-300 transition hover:bg-lime-500/30"
              >
                <Play className="h-3 w-3" />
                Show
              </button>
            </div>
          )}

          {refutationPvSan.length > 0 && move.linesAfter[0] && (
            <div className="flex items-center justify-between gap-2 rounded bg-neutral-950/80 px-2 py-1.5">
              <div className="min-w-0 truncate font-mono text-[11px] text-neutral-300">
                <span className="mr-1.5 font-semibold text-sky-400">
                  {isSuboptimal ? 'Punish' : 'Follow-up'} ({formatScore(move.linesAfter[0].score)}):
                </span>
                {refutationPvSan.join(' ')}
              </div>
              <button
                type="button"
                onClick={() =>
                  onStartPreview({
                    baseFen: move.fenAfter,
                    uciMoves: move.linesAfter[0].pv.slice(0, 6),
                    sanMoves: refutationPvSan,
                    step: 1,
                    label: isSuboptimal ? `Refutation after ${move.san}` : `Continuation after ${move.san}`,
                  })
                }
                className="inline-flex shrink-0 items-center gap-1 rounded bg-sky-500/20 px-2 py-0.5 text-[11px] font-semibold text-sky-300 transition hover:bg-sky-500/30"
              >
                <Play className="h-3 w-3" />
                Show
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
