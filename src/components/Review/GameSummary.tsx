import React from 'react';
import type { GameReviewSummary, MoveClassification } from '../../types/review';
import { CLASSIFICATION_META } from '../../analysis/moveClassifier';

interface GameSummaryProps {
  summary: GameReviewSummary;
  whiteName: string;
  blackName: string;
}

const SUMMARY_ROWS: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'blunder',
];

export const GameSummary: React.FC<GameSummaryProps> = ({ summary, whiteName, blackName }) => {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/90 p-3">
      {/* Accuracy Header */}
      <div className="mb-3 grid grid-cols-3 items-center gap-2 border-b border-neutral-800 pb-3 text-center">
        <div>
          <div className="truncate text-xs text-neutral-400">{whiteName}</div>
          <div className="mt-1 inline-block rounded-md bg-neutral-100 px-2.5 py-1 text-base font-extrabold text-neutral-950">
            {summary.white.accuracy.toFixed(1)}%
          </div>
        </div>
        <div className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">
          Accuracy
        </div>
        <div>
          <div className="truncate text-xs text-neutral-400">{blackName}</div>
          <div className="mt-1 inline-block rounded-md bg-neutral-800 px-2.5 py-1 text-base font-extrabold text-neutral-100 ring-1 ring-neutral-700">
            {summary.black.accuracy.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Opening name */}
      {summary.openingName && (
        <div className="mb-2.5 flex items-center justify-center gap-1.5 text-xs text-neutral-300">
          {summary.openingEco && (
            <span className="rounded bg-neutral-800 px-1.5 py-0.5 font-mono text-[10px] text-amber-400">
              {summary.openingEco}
            </span>
          )}
          <span className="truncate font-medium">{summary.openingName}</span>
        </div>
      )}

      {/* Classification counts */}
      <div className="space-y-1 text-xs">
        {SUMMARY_ROWS.map((cls) => {
          const meta = CLASSIFICATION_META[cls];
          const wCount = summary.white.counts[cls];
          const bCount = summary.black.counts[cls];
          if (
            wCount === 0 &&
            bCount === 0 &&
            (cls === 'brilliant' || cls === 'great' || cls === 'book')
          ) {
            return null;
          }

          return (
            <div key={cls} className="grid grid-cols-3 items-center py-0.5">
              <div className="text-center font-bold" style={{ color: wCount > 0 ? meta.color : '#525252' }}>
                {wCount}
              </div>
              <div className="flex items-center justify-center gap-1.5 text-neutral-300">
                <span
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white"
                  style={{ backgroundColor: meta.color }}
                >
                  {meta.symbol}
                </span>
                <span>{meta.label}</span>
              </div>
              <div className="text-center font-bold" style={{ color: bCount > 0 ? meta.color : '#525252' }}>
                {bCount}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
