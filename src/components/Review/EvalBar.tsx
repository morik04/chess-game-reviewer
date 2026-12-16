import React from 'react';
import type { NormalizedScore } from '../../types/engine';
import { formatScore } from '../../engine/uciParser';
import { scoreToEvalBarPercent } from '../../analysis/winProbability';

interface EvalBarProps {
  score: NormalizedScore | null;
  flipped: boolean;
}

export const EvalBar: React.FC<EvalBarProps> = ({ score, flipped }) => {
  const effectiveScore: NormalizedScore = score ?? { type: 'cp', value: 0 };
  const whitePercent = scoreToEvalBarPercent(effectiveScore);
  const label = score ? formatScore(effectiveScore) : '0.0';

  const whiteAhead =
    effectiveScore.type === 'mate' ? effectiveScore.value > 0 : effectiveScore.value >= 0;

  // When not flipped, White is at the bottom; when flipped, White is at the top.
  const whiteHeight = `${whitePercent}%`;
  const showLabelAtBottom = flipped ? !whiteAhead : whiteAhead;

  return (
    <div
      className="relative flex h-full w-7 shrink-0 flex-col overflow-hidden rounded-md bg-neutral-800 shadow-lg ring-1 ring-white/10 sm:w-8"
      title={`Evaluation: ${label}`}
      aria-label={`Engine evaluation ${label}`}
    >
      {/* Black background fills entire bar; White fill anchors to bottom or top */}
      <div
        className={`absolute right-0 left-0 bg-neutral-100 transition-all duration-300 ease-out ${
          flipped ? 'top-0' : 'bottom-0'
        }`}
        style={{ height: whiteHeight }}
      />

      {/* Midpoint tick */}
      <div className="pointer-events-none absolute top-1/2 right-0 left-0 h-[1px] bg-neutral-500/50" />

      {/* Numeric eval badge */}
      <span
        className={`pointer-events-none absolute right-0 left-0 text-center text-[10px] font-bold tracking-tight ${
          showLabelAtBottom ? 'bottom-1.5' : 'top-1.5'
        } ${whiteAhead ? 'text-neutral-900' : 'text-neutral-100'}`}
      >
        {label.replace(/^\+/, '')}
      </span>
    </div>
  );
};
