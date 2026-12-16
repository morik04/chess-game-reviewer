import React, { useMemo } from 'react';
import { Eye, GitBranch, Play, RotateCcw, Undo2 } from 'lucide-react';
import type { ParsedMove } from '../../types/chess';
import type { NormalizedScore } from '../../types/engine';
import type { AnalyzedMove, MoveClassification } from '../../types/review';
import type { ExplorationState, PreviewLineState } from '../../store/useReviewStore';
import { CLASSIFICATION_META } from '../../analysis/moveClassifier';
import { formatScore, uciPvToSan } from '../../engine/uciParser';
import { ClassificationIcon } from './ClassificationIcon';

interface MoveCoachCardProps {
  move: AnalyzedMove | null;
  parsedMove?: ParsedMove | null;
  isAnalyzing?: boolean;
  liveEval?: NormalizedScore | null;
  liveDepth?: number;
  previewLine: PreviewLineState | null;
  exploration: ExplorationState | null;
  onStartPreview: (preview: PreviewLineState) => void;
  onStopPreview: () => void;
  onStepPreview: (delta: number) => void;
  onSelectExplorationStep: (step: number) => void;
  onUndoExploration: () => void;
  onExitExploration: () => void;
}

/** High-contrast label colors tailored for Chess.com's light speech bubble */
const BUBBLE_LABEL_COLOR: Record<MoveClassification, string> = {
  brilliant: '#0e8580',
  great: '#386890',
  best: '#5c8a28',
  excellent: '#5c8a28',
  good: '#587050',
  book: '#8a6946',
  forced: '#587050',
  inaccuracy: '#b47b00',
  mistake: '#c26912',
  blunder: '#b82522',
};

function buildUnanalyzedMoveNote(parsedMove: ParsedMove, isAnalyzing?: boolean): string {
  const side = parsedMove.color === 'w' ? 'White' : 'Black';
  if (parsedMove.isCheckmate) {
    return `${side} delivers checkmate with ${parsedMove.san}. The game is decided.`;
  }
  if (isAnalyzing) {
    return `${side} plays ${parsedMove.san}. Calculating Stockfish evaluation and move rating…`;
  }
  if (parsedMove.isCheck) {
    return `${side} plays ${parsedMove.san}, putting the king in check.`;
  }
  if (parsedMove.isCastle) {
    return `${side} castles (${parsedMove.san}) to tuck the king away.`;
  }
  if (parsedMove.isCapture) {
    return `${side} captures with ${parsedMove.san}.`;
  }
  return `${side} plays ${parsedMove.san}.`;
}

const LCoachAvatar: React.FC<{ ringColor?: string }> = ({ ringColor }) => (
  <div className="relative shrink-0">
    <div
      className="h-16 w-16 overflow-hidden rounded-lg border-2 bg-[#1b1a18] shadow-md"
      style={{ borderColor: ringColor ?? '#3d3a36' }}
    >
      <img
        src={`${import.meta.env.BASE_URL}coach-l.jpg`}
        alt="L from Death Note"
        className="h-full w-full object-cover object-top"
      />
    </div>
    <span
      className="absolute -right-1 -bottom-1 rounded-[3px] bg-[#1b1a18] px-1.5 py-0.5 font-serif text-[10px] font-bold tracking-wider text-white ring-1 ring-white/20"
      title="L"
    >
      L
    </span>
  </div>
);

export const MoveCoachCard: React.FC<MoveCoachCardProps> = ({
  move,
  parsedMove,
  isAnalyzing,
  liveEval,
  liveDepth,
  previewLine,
  exploration,
  onStartPreview,
  onStopPreview,
  onStepPreview,
  onSelectExplorationStep,
  onUndoExploration,
  onExitExploration,
}) => {
  const bestPvSan = useMemo(() => {
    if (!move || !move.bestLinesBefore[0]?.pv.length) return [];
    return uciPvToSan(move.fenBefore, move.bestLinesBefore[0].pv, 6);
  }, [move]);

  const refutationPvSan = useMemo(() => {
    if (!move || !move.linesAfter[0]?.pv.length) return [];
    return uciPvToSan(move.fenAfter, move.linesAfter[0].pv, 6);
  }, [move]);

  const renderExplorationStrip = () => {
    if (!exploration) return null;
    return (
      <div className="mb-2.5 rounded-[5px] border border-[#81b64c]/30 bg-[#1e1c1a] px-2.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-[#a7d475]">
            <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#81b64c]" />
            <span className="truncate">Testing variation</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {exploration.step > 0 && (
              <button
                type="button"
                onClick={onUndoExploration}
                className="inline-flex items-center gap-1 rounded bg-[#312e2b] px-2 py-0.5 text-[10px] font-bold text-[#e8e6e3] transition hover:bg-[#3f3c38] hover:text-white"
                title="Undo last tested move and try another"
              >
                <Undo2 className="h-3 w-3" />
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={onExitExploration}
              className="inline-flex items-center gap-1 rounded bg-[#312e2b] px-2 py-0.5 text-[10px] font-bold text-[#e8e6e3] transition hover:bg-[#3f3c38] hover:text-white"
              title="Return to main game"
            >
              <RotateCcw className="h-3 w-3" />
              Game
            </button>
          </div>
        </div>

        {exploration.moves.length > 0 && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {exploration.moves.map((node, idx) => {
              const isCurrent = idx + 1 === exploration.step;
              const prefix =
                node.parsed.color === 'w'
                  ? `${node.parsed.moveNumber}. `
                  : idx === 0
                    ? `${node.parsed.moveNumber}... `
                    : '';
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => onSelectExplorationStep(idx + 1)}
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold transition ${
                    isCurrent
                      ? 'bg-[#81b64c] text-white'
                      : 'bg-[#2c2926] text-[#d5d3ce] hover:bg-[#3a3632]'
                  }`}
                >
                  <span>
                    {prefix}
                    {node.parsed.san}
                  </span>
                  {node.analyzed && (
                    <ClassificationIcon
                      classification={node.analyzed.classification}
                      className="h-3.5 w-3.5"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  if (previewLine) {
    return (
      <div className="border-b border-white/[0.07] bg-[#262421] px-4 py-3">
        <div className="flex items-start gap-3">
          <LCoachAvatar ringColor="#81b64c" />

          <div className="relative min-w-0 flex-1 rounded-lg bg-[#f4f3ef] px-3 py-2.5 text-[#262421] shadow-sm">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-4 -left-[6px] h-3 w-3 rotate-45 bg-[#f4f3ef]"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 text-xs font-bold text-[#262421]">
                <Eye className="h-3.5 w-3.5 shrink-0 text-[#5c8a28]" />
                <span className="truncate">{previewLine.label}</span>
              </div>
              <button
                type="button"
                onClick={onStopPreview}
                className="inline-flex shrink-0 items-center gap-1 rounded bg-[#262421] px-2 py-1 text-[11px] font-semibold text-white transition hover:bg-[#3a3733]"
              >
                <RotateCcw className="h-3 w-3" />
                Return
              </button>
            </div>

            <div className="mt-2 flex flex-wrap gap-1">
              {previewLine.sanMoves.map((san, idx) => {
                const isCurrent = idx + 1 === previewLine.step;
                return (
                  <button
                    key={`${san}-${idx}`}
                    type="button"
                    onClick={() => onStepPreview(idx + 1 - previewLine.step)}
                    className={`rounded px-1.5 py-0.5 font-mono text-xs font-semibold transition ${
                      isCurrent
                        ? 'bg-[#81b64c] text-white'
                        : 'bg-[#e3e1da] text-[#312e2b] hover:bg-[#d5d2c9]'
                    }`}
                  >
                    {san}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!move) {
    const liveScoreStr = liveEval ? formatScore(liveEval) : null;
    const liveWhiteAhead =
      liveEval && (liveEval.type === 'mate' ? liveEval.value > 0 : liveEval.value >= 0);

    return (
      <div className="border-b border-white/[0.07] bg-[#262421] px-4 py-3">
        {renderExplorationStrip()}
        <div className="flex items-start gap-3">
          <LCoachAvatar ringColor={exploration ? '#81b64c' : undefined} />

          <div className="relative min-w-0 flex-1 rounded-lg bg-[#f4f3ef] px-3.5 py-2.5 text-xs text-[#312e2b] shadow-sm">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-4 -left-[6px] h-3 w-3 rotate-45 bg-[#f4f3ef]"
            />
            {parsedMove ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-extrabold text-[#262421]">
                    {parsedMove.moveNumber}.{parsedMove.color === 'b' ? '.. ' : ' '}
                    {parsedMove.san}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {liveScoreStr && (
                      <span
                        className={`rounded-[4px] px-1.5 py-0.5 font-mono text-[11px] font-extrabold ${
                          liveWhiteAhead
                            ? 'bg-[#e2e0d8] text-[#262421]'
                            : 'bg-[#312e2b] text-white'
                        }`}
                      >
                        {liveScoreStr}
                      </span>
                    )}
                    <span className="rounded bg-[#e4e2dc] px-1.5 py-0.5 text-[10px] font-bold text-[#66625c]">
                      {isAnalyzing
                        ? liveDepth
                          ? `d${liveDepth}…`
                          : 'Analyzing…'
                        : 'Pending'}
                    </span>
                  </div>
                </div>
                <p className="mt-1 leading-snug text-[#4b4843]">
                  {buildUnanalyzedMoveNote(parsedMove, isAnalyzing)}
                </p>
              </>
            ) : (
              <>
                <div className="text-[13px] font-extrabold text-[#262421]">Starting Position</div>
                <p className="mt-1 leading-snug text-[#4b4843]">
                  {isAnalyzing
                    ? 'Calculating this game with Stockfish now — step through the moves or drag pieces to test lines.'
                    : 'Step through the moves or drag any piece on the board to test out alternative moves.'}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const meta = CLASSIFICATION_META[move.classification];
  const labelColor = BUBBLE_LABEL_COLOR[move.classification];
  const isSuboptimal =
    move.classification === 'inaccuracy' ||
    move.classification === 'mistake' ||
    move.classification === 'blunder';

  const evalScoreStr = formatScore(move.evalAfter);
  const whiteAhead =
    move.evalAfter.type === 'mate' ? move.evalAfter.value > 0 : move.evalAfter.value >= 0;

  return (
    <div className="border-b border-white/[0.07] bg-[#262421] px-4 py-3">
      {renderExplorationStrip()}

      {/* L Portrait + Chess.com White Speech Bubble */}
      <div className="flex items-start gap-3">
        <LCoachAvatar ringColor={meta.color} />

        <div className="relative min-w-0 flex-1 rounded-lg bg-[#f4f3ef] px-3.5 py-2.5 shadow-sm">
          {/* Speech bubble tail pointing left toward L */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-4 -left-[6px] h-3 w-3 rotate-45 bg-[#f4f3ef]"
          />

          {/* Header row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <ClassificationIcon
                classification={move.classification}
                className="h-5 w-5"
                title={meta.label}
              />
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className="text-[13px] font-extrabold text-[#262421]">
                  {move.moveNumber}.{move.color === 'b' ? '.. ' : ' '}
                  {move.san}
                </span>
                <span className="text-xs font-bold" style={{ color: labelColor }}>
                  {meta.label}
                </span>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-[4px] px-1.5 py-0.5 font-mono text-[11px] font-extrabold ${
                whiteAhead
                  ? 'bg-[#e2e0d8] text-[#262421]'
                  : 'bg-[#312e2b] text-white'
              }`}
            >
              {evalScoreStr}
            </span>
          </div>

          {/* Coach explanation spoken by L */}
          <p className="mt-1.5 text-xs leading-snug text-[#403d39]">{move.coachNote}</p>
        </div>
      </div>

      {/* Engine Lines + Show Follow-Up Buttons */}
      {(bestPvSan.length > 0 || refutationPvSan.length > 0) && (
        <div className="mt-2.5 space-y-1.5">
          {isSuboptimal && bestPvSan.length > 0 && move.bestLinesBefore[0] && (
            <div className="flex items-center justify-between gap-2 rounded-[4px] bg-[#1e1c1a] px-2.5 py-1.5">
              <div className="min-w-0 truncate font-mono text-[11px] text-[#d5d3ce]">
                <span className="mr-1.5 font-sans font-bold text-[#81b64c]">
                  Best ({formatScore(move.bestLinesBefore[0].score)})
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
                className="inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-[#383531] px-2 py-1 text-[11px] font-bold text-white transition hover:bg-[#494540]"
              >
                <Play className="h-2.5 w-2.5 fill-current" />
                Show
              </button>
            </div>
          )}

          {refutationPvSan.length > 0 && move.linesAfter[0] && (
            <div className="flex items-center justify-between gap-2 rounded-[4px] bg-[#1e1c1a] px-2.5 py-1.5">
              <div className="min-w-0 truncate font-mono text-[11px] text-[#d5d3ce]">
                <span className="mr-1.5 font-sans font-bold text-[#9e9b97]">
                  {isSuboptimal ? 'Refutation' : 'Follow-up'} ({formatScore(move.linesAfter[0].score)})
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
                className="inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-[#383531] px-2 py-1 text-[11px] font-bold text-white transition hover:bg-[#494540]"
              >
                <Play className="h-2.5 w-2.5 fill-current" />
                Show
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
