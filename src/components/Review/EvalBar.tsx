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

  const whiteHeight = `${whitePercent}%`;
  const showLabelAtBottom = flipped ? !whiteAhead : whiteAhead;

  return (
    <div
      className="relative flex w-6 shrink-0 self-stretch flex-col overflow-hidden rounded-[3px] bg-[#403d39] shadow-[0_4px_14px_rgba(0,0,0,0.35)] ring-1 ring-black/30 sm:w-7"
      title={`Evaluation: ${label}`}
      aria-label={`Engine evaluation ${label}`}
    >
      {/* White advantage bar */}
      <div
        className={`absolute right-0 left-0 bg-[#ffffff] transition-all duration-300 ease-out ${
          flipped ? 'top-0' : 'bottom-0'
        }`}
        style={{ height: whiteHeight }}
      />

      {/* Midpoint tick */}
      <div className="pointer-events-none absolute top-1/2 right-0 left-0 h-[1px] bg-black/20" />

      {/* Numeric eval badge */}
      <span
        className={`pointer-events-none absolute right-0 left-0 text-center text-[10px] font-extrabold tracking-tight ${
          showLabelAtBottom ? 'bottom-1' : 'top-1'
        } ${whiteAhead ? 'text-[#403d39]' : 'text-[#ffffff]'}`}
      >
        {label.replace(/^\+/, '')}
      </span>
    </div>
  );
};
