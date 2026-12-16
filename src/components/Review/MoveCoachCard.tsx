import React, { useMemo } from 'react';
import { Eye, Play, RotateCcw } from 'lucide-react';
import type { ParsedMove } from '../../types/chess';
import type { AnalyzedMove } from '../../types/review';
import type { PreviewLineState } from '../../store/useReviewStore';
import { CLASSIFICATION_META } from '../../analysis/moveClassifier';
import { formatScore, uciPvToSan } from '../../engine/uciParser';

interface MoveCoachCardProps {
  move: AnalyzedMove | null;
  parsedMove?: ParsedMove | null;
  previewLine: PreviewLineState | null;
  onStartPreview: (preview: PreviewLineState) => void;
  onStopPreview: () => void;
  onStepPreview: (delta: number) => void;
}

function buildUnanalyzedMoveNote(parsedMove: ParsedMove): string {
  const side = parsedMove.color === 'w' ? 'White' : 'Black';
  if (parsedMove.isCheckmate) {
    return `${side} delivers checkmate with ${parsedMove.san}. The game is decided.`;
  }
  if (parsedMove.isCheck) {
    return `${side} plays ${parsedMove.san}, putting the king in check. Run Review for my full evaluation.`;
  }
  if (parsedMove.isCastle) {
    return `${side} castles (${parsedMove.san}) to tuck the king away. Run Review to evaluate the position.`;
  }
  if (parsedMove.isCapture) {
    return `${side} captures with ${parsedMove.san}. Run Review to see if this trade holds up.`;
  }
  return `${side} plays ${parsedMove.san}. Run Review if you'd like my full Stockfish calculation.`;
}

const LCoachAvatar: React.FC<{ ringColor?: string }> = ({ ringColor }) => (
  <div className="relative shrink-0">
    <div
      className="h-14 w-14 overflow-hidden rounded-xl border-2 bg-neutral-950 shadow-lg sm:h-16 sm:w-16"
      style={{ borderColor: ringColor ?? '#404040' }}
    >
      <img
        src="/coach-l.jpg"
        alt="L from Death Note"
        className="h-full w-full object-cover object-top"
      />
    </div>
    <span
      className="absolute -right-1 -bottom-1 rounded bg-neutral-950 px-1.5 py-0.5 font-serif text-[10px] font-bold tracking-wider text-neutral-100 ring-1 ring-neutral-700"
      title="L"
    >
      L
    </span>
  </div>
);

export const MoveCoachCard: React.FC<MoveCoachCardProps> = ({
  move,
  parsedMove,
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
        <div className="flex items-start gap-3">
          <LCoachAvatar ringColor="#10b981" />

          <div className="relative min-w-0 flex-1 rounded-xl border border-emerald-500/40 bg-neutral-950 px-3 py-2.5">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-4 -left-[7px] h-3 w-3 rotate-45 border-b border-l border-emerald-500/40 bg-neutral-950"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Eye className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{previewLine.label}</span>
              </div>
              <button
                type="button"
                onClick={onStopPreview}
                className="inline-flex shrink-0 items-center gap-1 rounded bg-neutral-800 px-2 py-1 text-[11px] font-medium text-neutral-200 transition hover:bg-neutral-700"
              >
                <RotateCcw className="h-3 w-3" />
                Return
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
              Use ← / → keys or click moves above to step through this line.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!move) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/90 p-3">
        <div className="flex items-start gap-3">
          <LCoachAvatar />

          <div className="relative min-w-0 flex-1 rounded-xl border border-neutral-700/80 bg-neutral-950 px-3 py-2.5 text-xs text-neutral-400">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-4 -left-[7px] h-3 w-3 rotate-45 border-b border-l border-neutral-700/80 bg-neutral-950"
            />
            {parsedMove ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-neutral-100">
                    {parsedMove.moveNumber}.{parsedMove.color === 'b' ? '.. ' : ' '}
                    {parsedMove.san}
                  </span>
                  <span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] font-medium text-neutral-400">
                    Not reviewed
                  </span>
                </div>
                <p className="mt-1.5 leading-relaxed text-neutral-300">
                  {buildUnanalyzedMoveNote(parsedMove)}
                </p>
              </>
            ) : (
              <>
                <div className="font-semibold text-neutral-100">Starting Position</div>
                <p className="mt-1 leading-relaxed text-neutral-300">
                  Step through the moves or run Stockfish review — I&apos;ll point out every strong
                  find, mistake, and refutation.
                </p>
              </>
            )}
          </div>
        </div>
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
      {/* L Portrait + Speech Bubble */}
      <div className="flex items-start gap-3">
        <LCoachAvatar ringColor={meta.color} />

        <div className="relative min-w-0 flex-1 rounded-xl border border-neutral-700/80 bg-neutral-950 px-3 py-2.5">
          {/* Speech bubble tail pointing left toward L */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-4 -left-[7px] h-3 w-3 rotate-45 border-b border-l border-neutral-700/80 bg-neutral-950"
          />

          {/* Header row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold text-white shadow"
                style={{ backgroundColor: meta.color }}
              >
                {meta.symbol}
              </span>
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="font-mono text-sm font-bold text-neutral-100">
                  {move.moveNumber}.{move.color === 'b' ? '.. ' : ' '}
                  {move.san}
                </span>
                <span className="text-xs font-semibold" style={{ color: meta.color }}>
                  {meta.label}
                </span>
              </div>
            </div>
            <span className="shrink-0 rounded bg-neutral-800 px-2 py-0.5 font-mono text-xs font-bold text-neutral-200">
              {formatScore(move.evalAfter)}
            </span>
          </div>

          {/* Coach explanation spoken by L */}
          <p className="mt-1.5 text-xs leading-relaxed text-neutral-300">{move.coachNote}</p>
        </div>
      </div>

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
